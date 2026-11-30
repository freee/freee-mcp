/**
 * Google APIs の partial response（`fields` パラメータ）と同じ文法で、
 * JSON レスポンスから必要なフィールドだけを残す。
 *
 * 文法:
 *   fields   := field ("," field)*
 *   field    := path ("(" fields ")")?
 *   path     := name ("/" name)*
 *   name     := [A-Za-z0-9_]+ | "*"
 *
 * - `a,b`      : a と b を選ぶ
 * - `a/b`      : a の中の b だけを選ぶ（`a(b)` と同じ）
 * - `a(b,c)`   : a の中の b と c を選ぶ
 * - `*`        : その階層の全フィールド
 * - 配列は透過的に扱い、各要素に同じ選択を適用する
 * - 子を指定しないフィールドは丸ごと返す
 * - 存在しないフィールドは黙って捨てる
 *
 * 射影（選択）だけを扱い、フィルタや式の評価は持たない。パース時に長さ・深さ・
 * フィールド数の上限をかけるので、適用コストはレスポンスサイズに比例する。
 */

export const FIELDS_MAX_LENGTH = 1000;
export const FIELDS_MAX_DEPTH = 8;
export const FIELDS_MAX_COUNT = 100;

/** 子の選択。`true` はそのフィールドを丸ごと返すことを表す。 */
type SelectionNode = true | Selection;
export type Selection = Map<string, SelectionNode>;

export class FieldSelectorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FieldSelectorError';
  }
}

const NAME_CHAR = /[A-Za-z0-9_]/;

/**
 * 2 つの選択を合成した新しい選択を返す（引数は変更しない）。
 * どちらかが丸ごと指定なら丸ごとが勝つ（`a,a/b` は `a` と同じ）。
 */
function combineNodes(a: SelectionNode, b: SelectionNode): SelectionNode {
  if (a === true || b === true) {
    return true;
  }
  const combined: Selection = new Map(a);
  for (const [key, node] of b) {
    const existing = combined.get(key);
    combined.set(key, existing === undefined ? node : combineNodes(existing, node));
  }
  return combined;
}

class Parser {
  private pos = 0;
  private fieldCount = 0;

  constructor(private readonly input: string) {}

  parse(): Selection {
    const selection = this.parseFields(0);
    if (this.pos < this.input.length) {
      this.fail(`予期しない文字 '${this.input[this.pos]}'`);
    }
    return selection;
  }

  private fail(reason: string): never {
    throw new FieldSelectorError(`fields の構文エラー (${this.pos} 文字目): ${reason}`);
  }

  private peek(): string | undefined {
    return this.input[this.pos];
  }

  private parseFields(depth: number): Selection {
    const selection: Selection = new Map();
    for (;;) {
      this.parseField(selection, depth);
      if (this.peek() !== ',') {
        return selection;
      }
      this.pos++;
    }
  }

  private parseField(selection: Selection, depth: number): void {
    const names: string[] = [this.parseName()];
    while (this.peek() === '/') {
      this.pos++;
      names.push(this.parseName());
    }
    if (depth + names.length > FIELDS_MAX_DEPTH) {
      throw new FieldSelectorError(`fields の階層が深すぎます (最大 ${FIELDS_MAX_DEPTH} 階層)`);
    }

    let leaf: SelectionNode = true;
    if (this.peek() === '(') {
      this.pos++;
      leaf = this.parseFields(depth + names.length);
      if (this.peek() !== ')') {
        this.fail("')' が必要です");
      }
      this.pos++;
    }

    // `a/b/c(d)` を `a(b(c(d)))` に展開してマージする
    let node: SelectionNode = leaf;
    for (let i = names.length - 1; i > 0; i--) {
      node = new Map([[names[i], node]]);
    }
    const existing = selection.get(names[0]);
    selection.set(names[0], existing === undefined ? node : combineNodes(existing, node));
  }

  private parseName(): string {
    if (this.peek() === '*') {
      this.pos++;
      this.countField();
      return '*';
    }
    const start = this.pos;
    while (this.pos < this.input.length && NAME_CHAR.test(this.input[this.pos])) {
      this.pos++;
    }
    if (this.pos === start) {
      this.fail(
        this.pos < this.input.length ? `予期しない文字 '${this.peek()}'` : 'フィールド名が必要です',
      );
    }
    this.countField();
    return this.input.slice(start, this.pos);
  }

  private countField(): void {
    this.fieldCount++;
    if (this.fieldCount > FIELDS_MAX_COUNT) {
      throw new FieldSelectorError(
        `fields のフィールド数が多すぎます (最大 ${FIELDS_MAX_COUNT} 個)`,
      );
    }
  }
}

/**
 * `fields` 文字列をパースする。空白は無視する。
 * 構文エラーや上限超過は FieldSelectorError を投げる。
 */
export function parseFields(input: string): Selection {
  if (input.length > FIELDS_MAX_LENGTH) {
    throw new FieldSelectorError(`fields が長すぎます (最大 ${FIELDS_MAX_LENGTH} 文字)`);
  }
  const compact = input.replace(/\s+/g, '');
  if (compact.length === 0) {
    throw new FieldSelectorError('fields が空です');
  }
  return new Parser(compact).parse();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function applyNode(value: unknown, node: SelectionNode): unknown {
  return node === true ? value : applySelection(value, node);
}

/**
 * 選択を JSON 値に適用する。入力は変更せず、新しい値を返す。
 * - 配列: 各要素に同じ選択を適用する
 * - オブジェクト: 選ばれたキーだけを残す（`*` は全キー）
 * - スカラー: 子の選択は意味を持たないのでそのまま返す
 */
export function applySelection(value: unknown, selection: Selection): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => applySelection(item, selection));
  }
  if (!isPlainObject(value)) {
    return value;
  }

  const wildcard = selection.get('*');
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    const named = selection.get(key);
    if (named === undefined && wildcard === undefined) {
      continue;
    }
    // `*/id,deals(amount)` のように両方に指定がある場合は合成する
    const node =
      named === undefined
        ? (wildcard as SelectionNode)
        : wildcard === undefined
          ? named
          : combineNodes(wildcard, named);
    result[key] = applyNode(child, node);
  }
  return result;
}

/** 選択の結果、トップレベルに何も残らなかったか。 */
export function isEmptySelectionResult(value: unknown): boolean {
  return isPlainObject(value) && Object.keys(value).length === 0;
}
