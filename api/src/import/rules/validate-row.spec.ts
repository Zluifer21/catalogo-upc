import { REASONS, validateRow } from './validate-row';

const VALID = [
  '2',
  'Leche Entera 1L',
  '778100434956',
  'LAC',
  'LAC-LEC',
  '2026-01-19T13:52:50Z',
  '2026-01-31T14:36:50Z',
  'mrivera',
  'kmartinez',
];

function row(overrides: Record<number, string> = {}): string[] {
  const fields = [...VALID];
  for (const [index, value] of Object.entries(overrides)) {
    fields[Number(index)] = value;
  }
  return fields;
}

function reasonsOf(fields: string[]): string[] {
  const result = validateRow(fields);
  return result.valid ? [] : result.reasons;
}

describe('validateRow', () => {
  it('accepts a valid row and builds the product', () => {
    const result = validateRow(VALID);
    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.product).toEqual({
      sourceId: 2,
      upcDescription: 'Leche Entera 1L',
      upcCode: '778100434956',
      categoryCode: 'LAC',
      subcategoryCode: 'LAC-LEC',
      dateAdded: new Date('2026-01-19T13:52:50Z'),
      updatedDate: new Date('2026-01-31T14:36:50Z'),
      addedBy: 'mrivera',
      modifiedBy: 'kmartinez',
    });
  });

  it('keeps the leading zero of a UPC', () => {
    const result = validateRow(row({ 2: '010433218194' }));
    expect(result.valid && result.product.upcCode).toBe('010433218194');
  });

  describe('UPC', () => {
    it.each([
      ['scientific notation', '4.24E+11'],
      ['a letter instead of a digit', '32871O122691'],
      ['11 digits', '10433218194'],
      ['13 digits', '7781004349560'],
      ['empty', ''],
    ])('rejects a UPC with %s', (_label, upc) => {
      expect(reasonsOf(row({ 2: upc }))).toEqual([REASONS.INVALID_UPC]);
    });
  });

  describe('required fields', () => {
    it('rejects an empty description', () => {
      expect(reasonsOf(row({ 1: '' }))).toEqual([REASONS.EMPTY_DESCRIPTION]);
    });

    it('rejects an empty category', () => {
      const reasons = reasonsOf(row({ 3: '' }));
      expect(reasons).toContain(REASONS.EMPTY_CATEGORY);
    });

    it('rejects an empty subcategory', () => {
      const reasons = reasonsOf(row({ 4: '' }));
      expect(reasons).toContain(REASONS.EMPTY_SUBCATEGORY);
    });

    it('rejects empty authors', () => {
      expect(reasonsOf(row({ 7: '' }))).toEqual([REASONS.EMPTY_ADDED_BY]);
      expect(reasonsOf(row({ 8: '' }))).toEqual([REASONS.EMPTY_MODIFIED_BY]);
    });

    it.each(['', 'abc', '-5', '1.5', '99999999999'])(
      'rejects the invalid Id "%s"',
      (id) => {
        expect(reasonsOf(row({ 0: id }))).toEqual([REASONS.INVALID_ID]);
      },
    );
  });

  describe('NUL character', () => {
    it('rejects a row with a NUL character in any field', () => {
      expect(reasonsOf(row({ 1: 'a\u0000b' }))).toEqual([
        REASONS.NUL_CHARACTER,
      ]);
    });

    it('rejects it even when the column count is also wrong', () => {
      expect(reasonsOf([...row({ 7: 'x\u0000' }), 'extra'])).toEqual([
        REASONS.NUL_CHARACTER,
      ]);
    });
  });

  describe('subcategory membership', () => {
    it('rejects a category code that contains a hyphen', () => {
      expect(reasonsOf(row({ 3: 'A-B', 4: 'A-B-1' }))).toEqual([
        REASONS.CATEGORY_WITH_HYPHEN,
      ]);
    });

    it('keeps a subcategory with several hyphens under its single category', () => {
      const result = validateRow(row({ 3: 'A', 4: 'A-B-1' }));
      expect(result.valid).toBe(true);
    });

    it('rejects a subcategory from another category (BEB with LAC-LEC)', () => {
      expect(reasonsOf(row({ 3: 'BEB', 4: 'LAC-LEC' }))).toEqual([
        REASONS.SUBCATEGORY_NOT_IN_CATEGORY,
      ]);
    });

    it('rejects a subcategory that only starts with the category letters', () => {
      expect(reasonsOf(row({ 3: 'LAC', 4: 'LACTEOS-X' }))).toEqual([
        REASONS.SUBCATEGORY_NOT_IN_CATEGORY,
      ]);
    });
  });

  describe('dates', () => {
    it.each([
      ['a day that does not exist', '2026-02-30T10:00:00Z'],
      ['another format', '15/03/2026 10:00'],
      ['no UTC marker', '2026-01-19T13:52:50'],
      ['an hour out of range', '2026-01-19T25:00:00Z'],
      ['empty', ''],
    ])('rejects a creation date with %s', (_label, date) => {
      expect(reasonsOf(row({ 5: date }))).toEqual([REASONS.INVALID_DATE_ADDED]);
    });

    it('rejects an invalid modification date', () => {
      expect(reasonsOf(row({ 6: '2026-02-30T10:00:00Z' }))).toEqual([
        REASONS.INVALID_UPDATED_DATE,
      ]);
    });

    it('accepts a leap day', () => {
      expect(validateRow(row({ 5: '2024-02-29T00:00:00Z' })).valid).toBe(true);
    });

    it('rejects a modification before the creation', () => {
      expect(
        reasonsOf(
          row({ 5: '2026-03-01T10:00:00Z', 6: '2026-02-01T10:00:00Z' }),
        ),
      ).toEqual([REASONS.UPDATED_BEFORE_ADDED]);
    });

    it('accepts a modification equal to the creation', () => {
      expect(
        validateRow(
          row({ 5: '2026-03-01T10:00:00Z', 6: '2026-03-01T10:00:00Z' }),
        ).valid,
      ).toBe(true);
    });
  });

  describe('column count', () => {
    it('rejects a row with extra columns and does not reinterpret it', () => {
      expect(reasonsOf([...VALID, 'sobrante'])).toEqual([
        REASONS.WRONG_COLUMN_COUNT,
      ]);
    });

    it('rejects a row with missing columns', () => {
      expect(reasonsOf(VALID.slice(0, 8))).toEqual([
        REASONS.WRONG_COLUMN_COUNT,
      ]);
    });
  });

  describe('values that would not fit in the database', () => {
    it('rejects a description over 200 characters', () => {
      expect(reasonsOf(row({ 1: 'x'.repeat(201) }))).toEqual([
        REASONS.DESCRIPTION_TOO_LONG,
      ]);
    });

    it('accepts a description of exactly 200 characters', () => {
      expect(validateRow(row({ 1: 'x'.repeat(200) })).valid).toBe(true);
    });

    it('rejects an author over 100 characters', () => {
      expect(reasonsOf(row({ 7: 'a'.repeat(101) }))).toEqual([
        REASONS.AUTHOR_TOO_LONG,
      ]);
    });
  });

  it('reports every problem of a row, not only the first', () => {
    const reasons = reasonsOf(row({ 1: '', 2: '123', 7: '' }));
    expect(reasons).toEqual([
      REASONS.EMPTY_DESCRIPTION,
      REASONS.INVALID_UPC,
      REASONS.EMPTY_ADDED_BY,
    ]);
  });
});
