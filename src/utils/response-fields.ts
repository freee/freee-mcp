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
 * - 存在しないフィールドは捨てる（findUnmatchedFields で一覧できる）
 * - 空白は区切り記号の前後だけ許す（`a , b(c)` は可、`a b` は構文エラー）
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
const WHITESPACE = /\s/;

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
    const rest = this.peek();
    if (rest !== undefined) {
      this.fail(`予期しない文字 '${rest}'`);
    }
    return selection;
  }

  private fail(reason: string): never {
    // 利用者が数えやすいよう、元の入力での 1 始まりの位置を返す
    throw new FieldSelectorError(`fields の構文エラー (${this.pos + 1} 文字目): ${reason}`);
  }

  /** 空白を読み飛ばしてから次の文字を返す。名前の途中では呼ばない。 */
  private peek(): string | undefined {
    while (this.pos < this.input.length && WHITESPACE.test(this.input[this.pos])) {
      this.pos++;
    }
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
      const next = this.input[this.pos];
      this.fail(next === undefined ? 'フィールド名が必要です' : `予期しない文字 '${next}'`);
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
 * `fields` 文字列をパースする。
 * 構文エラーや上限超過は FieldSelectorError を投げる。
 */
export function parseFields(input: string): Selection {
  if (input.length > FIELDS_MAX_LENGTH) {
    throw new FieldSelectorError(`fields が長すぎます (最大 ${FIELDS_MAX_LENGTH} 文字)`);
  }
  if (input.trim().length === 0) {
    throw new FieldSelectorError('fields が空です');
  }
  return new Parser(input).parse();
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

const joinPath = (prefix: string, key: string): string => (prefix ? `${prefix}/${key}` : key);

/**
 * レスポンスのどこにも一致しなかった名前付きフィールドを `a/b` 形式で返す。
 * LLM がキー名を書き間違えたことに気づけるようにするための補助。
 *
 * - 親のオブジェクトに 1 度もたどり着かなかったフィールドは数えない
 *   （例: `tax_list/code` で `tax_list` が無ければ `tax_list` だけを返す。
 *   空配列や null の下も数えない）
 * - 配列ではいずれかの要素に存在すれば一致とみなす
 * - `*` 自体は報告しない。`*` の下の名前付きフィールドは `*\/x` のように返す
 */
export function findUnmatchedFields(value: unknown, selection: Selection): string[] {
  // パース結果の各 Selection はツリー内で 1 度しか現れないので、識別子として使える
  const visited = new Map<Selection, { prefix: string; matched: Set<string> }>();

  const walk = (current: unknown, sel: Selection, prefix: string): void => {
    if (Array.isArray(current)) {
      for (const item of current) walk(item, sel, prefix);
      return;
    }
    if (!isPlainObject(current)) {
      return;
    }
    let state = visited.get(sel);
    if (!state) {
      state = { prefix, matched: new Set() };
      visited.set(sel, state);
    }
    for (const [key, node] of sel) {
      if (key === '*') {
        if (node !== true) {
          for (const child of Object.values(current)) walk(child, node, joinPath(prefix, '*'));
        }
        continue;
      }
      if (!Object.hasOwn(current, key)) {
        continue;
      }
      state.matched.add(key);
      if (node !== true) {
        walk(current[key], node, joinPath(prefix, key));
      }
    }
  };

  walk(value, selection, '');

  const unmatched: string[] = [];
  for (const [sel, { prefix, matched }] of visited) {
    for (const key of sel.keys()) {
      if (key !== '*' && !matched.has(key)) {
        unmatched.push(joinPath(prefix, key));
      }
    }
  }
  return unmatched;
}
