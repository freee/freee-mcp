import { describe, expect, it } from 'vitest';
import {
  applySelection,
  FIELDS_MAX_COUNT,
  FIELDS_MAX_DEPTH,
  FIELDS_MAX_LENGTH,
  FieldSelectorError,
  findUnmatchedFields,
  parseFields,
} from './response-fields.js';

const select = (value: unknown, fields: string): unknown =>
  applySelection(value, parseFields(fields));

const deals = {
  deals: [
    {
      id: 1,
      issue_date: '2026-11-01',
      amount: 11000,
      partner_id: 9,
      details: [
        { id: 10, account_item_id: 100, tax_code: 136, amount: 11000, tag_ids: [1, 2] },
        { id: 11, account_item_id: 101, tax_code: 136, amount: 500, tag_ids: [] },
      ],
      payments: [{ id: 20, date: '2026-11-30', amount: 11000 }],
    },
  ],
  meta: { total_count: 1 },
};

describe('applySelection', () => {
  it('selects top-level fields', () => {
    expect(select({ a: 1, b: 2, c: 3 }, 'a,c')).toEqual({ a: 1, c: 3 });
  });

  it('applies the selection to each array element transparently', () => {
    expect(select(deals, 'deals(id,amount)')).toEqual({ deals: [{ id: 1, amount: 11000 }] });
  });

  it('supports nested parentheses and keeps unselected-children fields whole', () => {
    expect(select(deals, 'deals(id,details(account_item_id,tag_ids)),meta')).toEqual({
      deals: [
        {
          id: 1,
          details: [
            { account_item_id: 100, tag_ids: [1, 2] },
            { account_item_id: 101, tag_ids: [] },
          ],
        },
      ],
      meta: { total_count: 1 },
    });
  });

  it('treats a/b the same as a(b)', () => {
    expect(select(deals, 'deals/id,deals/details/amount')).toEqual(
      select(deals, 'deals(id,details(amount))'),
    );
  });

  it('lets a whole-field selection win over a sub-selection', () => {
    expect(select(deals, 'meta/total_count,meta')).toEqual({ meta: { total_count: 1 } });
    expect(select({ a: { x: 1, y: 2 } }, 'a,a/x')).toEqual({ a: { x: 1, y: 2 } });
  });

  it('supports the * wildcard', () => {
    expect(select(deals, 'deals/payments/*')).toEqual({
      deals: [{ payments: [{ id: 20, date: '2026-11-30', amount: 11000 }] }],
    });
    expect(select({ a: { x: 1, y: 2 }, b: { x: 3, z: 4 } }, '*/x')).toEqual({
      a: { x: 1 },
      b: { x: 3 },
    });
  });

  it('combines a wildcard with a named selection without mutating the selection', () => {
    const selection = parseFields('*/x,a/y');
    const input = { a: { x: 1, y: 2, z: 3 }, b: { x: 4, y: 5 } };
    expect(applySelection(input, selection)).toEqual({ a: { x: 1, y: 2 }, b: { x: 4 } });
    // 2 回目も同じ結果（選択が書き換わっていない）
    expect(applySelection(input, selection)).toEqual({ a: { x: 1, y: 2 }, b: { x: 4 } });
  });

  it('drops missing fields silently', () => {
    expect(select({ a: 1 }, 'a,nope,nested/deeper')).toEqual({ a: 1 });
  });

  it('returns scalars and nulls as-is when a sub-selection is given', () => {
    expect(select({ a: 1, b: null }, 'a/x,b/y')).toEqual({ a: 1, b: null });
  });

  it('handles a top-level array', () => {
    expect(
      select(
        [
          { id: 1, name: 'x' },
          { id: 2, name: 'y' },
        ],
        'id',
      ),
    ).toEqual([{ id: 1 }, { id: 2 }]);
  });

  it('does not mutate the input', () => {
    const input = structuredClone(deals);
    select(input, 'deals(id)');
    expect(input).toEqual(deals);
  });
});

describe('parseFields', () => {
  it('allows whitespace around delimiters', () => {
    expect(select({ a: { b: 1, c: 2 }, d: 3 }, ' a ( b ) , d ')).toEqual({ a: { b: 1 }, d: 3 });
    expect(select({ a: { b: 1 } }, 'a / b')).toEqual({ a: { b: 1 } });
  });

  it('rejects whitespace inside a name (e.g. a missing comma)', () => {
    expect(() => parseFields('id amount')).toThrow("予期しない文字 'a'");
  });

  it('reports a 1-based position in the original input', () => {
    expect(() => parseFields('id amount')).toThrow('(4 文字目)');
    expect(() => parseFields('  a(b')).toThrow('(6 文字目)');
  });

  it.each([
    ['', 'fields が空です'],
    ['   ', 'fields が空です'],
    ['a,', 'フィールド名が必要です'],
    [',a', "予期しない文字 ','"],
    ['a//b', "予期しない文字 '/'"],
    ['a(b', "')' が必要です"],
    ['a(b))', "予期しない文字 ')'"],
    ['a()', "予期しない文字 ')'"],
    ['a.b', "予期しない文字 '.'"],
    ['a[0]', "予期しない文字 '['"],
    ['a*', "予期しない文字 '*'"],
  ])('rejects %j', (input, message) => {
    expect(() => parseFields(input)).toThrow(FieldSelectorError);
    expect(() => parseFields(input)).toThrow(message);
  });

  it('rejects input longer than the limit', () => {
    expect(() => parseFields('a'.repeat(FIELDS_MAX_LENGTH + 1))).toThrow(/長すぎます/);
  });

  it('enforces the depth limit across both / and parentheses', () => {
    const ok = Array.from({ length: FIELDS_MAX_DEPTH }, (_, i) => `f${i}`).join('/');
    expect(() => parseFields(ok)).not.toThrow();
    const tooDeepSlash = `${ok}/x`;
    expect(() => parseFields(tooDeepSlash)).toThrow(/階層が深すぎます/);
    const tooDeepParen = `${'a('.repeat(FIELDS_MAX_DEPTH)}x${')'.repeat(FIELDS_MAX_DEPTH)}`;
    expect(() => parseFields(tooDeepParen)).toThrow(/階層が深すぎます/);
  });

  it('enforces the field count limit', () => {
    const ok = Array.from({ length: FIELDS_MAX_COUNT }, (_, i) => `f${i}`).join(',');
    expect(() => parseFields(ok)).not.toThrow();
    expect(() => parseFields(`${ok},extra`)).toThrow(/フィールド数が多すぎます/);
  });
});

describe('findUnmatchedFields', () => {
  const unmatched = (value: unknown, fields: string): string[] =>
    findUnmatchedFields(value, parseFields(fields));

  it('returns nothing when every field matched', () => {
    expect(unmatched(deals, 'deals(id,details(amount)),meta')).toEqual([]);
  });

  it('reports a misspelled top-level field', () => {
    expect(unmatched(deals, 'deal,meta')).toEqual(['deal']);
  });

  it('reports a misspelled nested field with its path', () => {
    expect(unmatched(deals, 'deals(id,isue_date,details(amout))')).toEqual([
      'deals/isue_date',
      'deals/details/amout',
    ]);
  });

  it('does not report children of a missing parent', () => {
    expect(unmatched(deals, 'tax_list(code,name_ja)')).toEqual(['tax_list']);
  });

  it('treats a field present in any array element as matched', () => {
    expect(unmatched({ items: [{ id: 1 }, { id: 2, note: 'x' }] }, 'items(id,note)')).toEqual([]);
  });

  it('does not report under empty arrays, nulls or scalars', () => {
    expect(unmatched({ a: [], b: null, c: 1 }, 'a/x,b/y,c/z')).toEqual([]);
  });

  it('reports named fields under a wildcard', () => {
    expect(unmatched({ a: { x: 1 }, b: { x: 2 } }, '*/x,*/nope')).toEqual(['*/nope']);
  });
});
