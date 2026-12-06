import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { evaluateRows } from './evaluate-rows';
import type { EvaluatedRow, RawRow } from './types';
import { REASONS } from './validate-row';

const CSV_PATH = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'data',
  'productos.csv',
);

/** Minimal reader for this test: the tolerant production reader comes later. */
function readCsv(): RawRow[] {
  // csv-parse types do not describe the shape returned when `info` is on.
  const records = parse(readFileSync(CSV_PATH), {
    bom: true,
    relax_column_count: true,
    info: true,
  }) as unknown as { record: string[]; info: { lines: number } }[];

  // The first record is the header, which is line 1 of the file.
  return records
    .slice(1)
    .map(({ record, info }) => ({ lineNumber: info.lines, fields: record }));
}

function countBy(rows: EvaluatedRow[], status: EvaluatedRow['status']) {
  return rows.filter((row) => row.status === status).length;
}

describe('evaluateRows over data/productos.csv', () => {
  const rows = evaluateRows(readCsv());
  const byLine = new Map(rows.map((row) => [row.lineNumber, row]));

  it('reads the 120 data rows, one result per row', () => {
    expect(rows).toHaveLength(120);
    expect(new Set(rows.map((row) => row.lineNumber)).size).toBe(120);
  });

  it('classifies 107 loadable, 2 duplicate and 11 rejected rows', () => {
    const loadable = countBy(rows, 'loaded') + countBy(rows, 'normalized');
    expect(loadable).toBe(107);
    expect(countBy(rows, 'normalized')).toBe(2);
    expect(countBy(rows, 'duplicate')).toBe(2);
    expect(countBy(rows, 'rejected')).toBe(11);
  });

  it('yields 5 categories, 17 subcategories and 107 distinct UPCs', () => {
    const loadable = rows.filter(
      (row) => row.status === 'loaded' || row.status === 'normalized',
    );
    const products = loadable.map((row) => row.product!);
    expect(new Set(products.map((p) => p.categoryCode)).size).toBe(5);
    expect(new Set(products.map((p) => p.subcategoryCode)).size).toBe(17);
    expect(new Set(products.map((p) => p.upcCode)).size).toBe(107);
  });

  it('marks the repeated rows with the line of the original', () => {
    expect(byLine.get(11)).toMatchObject({
      status: 'duplicate',
      duplicateOfLine: 10,
    });
    expect(byLine.get(17)).toMatchObject({
      status: 'duplicate',
      duplicateOfLine: 3,
    });
  });

  it('flags the two rows that needed normalization', () => {
    expect(byLine.get(54)?.status).toBe('normalized');
    expect(byLine.get(62)?.status).toBe('normalized');
  });

  it.each([
    [32, REASONS.INVALID_UPC],
    [39, REASONS.INVALID_UPC],
    [45, REASONS.INVALID_UPC],
    [76, REASONS.EMPTY_DESCRIPTION],
    [81, REASONS.SUBCATEGORY_NOT_IN_CATEGORY],
    [86, REASONS.EMPTY_CATEGORY],
    [91, REASONS.EMPTY_SUBCATEGORY],
    [101, REASONS.INVALID_DATE_ADDED],
    [106, REASONS.INVALID_DATE_ADDED],
    [111, REASONS.UPDATED_BEFORE_ADDED],
    [116, REASONS.WRONG_COLUMN_COUNT],
  ])('rejects line %i with its reason', (line, reason) => {
    const row = byLine.get(line);
    expect(row?.status).toBe('rejected');
    expect(row?.reasons).toContain(reason);
  });

  it('stores a NUL character as its visible escape in the original fields', () => {
    const [evaluated] = evaluateRows([
      {
        lineNumber: 2,
        fields: ['1', 'a\u0000b', '1', 'X', 'X-Y', '', '', '', ''],
      },
    ]);
    expect(evaluated.status).toBe('rejected');
    expect(evaluated.raw[1]).toBe('a\\u0000b');
    expect(evaluated.raw.join('')).not.toContain('\u0000');
  });

  it('keeps the original fields of every row', () => {
    expect(byLine.get(54)?.raw[2]).not.toBe(byLine.get(54)?.product?.upcCode);
    expect(byLine.get(116)?.raw.length).toBeGreaterThan(9);
  });
});
