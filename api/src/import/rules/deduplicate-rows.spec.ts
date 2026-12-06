import { deduplicateRows } from './deduplicate-rows';
import type { EvaluatedRow } from './types';

function valid(
  lineNumber: number,
  sourceId: number,
  upc: string,
): EvaluatedRow {
  return {
    lineNumber,
    raw: [],
    status: 'loaded',
    reasons: [],
    product: {
      sourceId,
      upcDescription: 'Producto',
      upcCode: upc,
      categoryCode: 'LAC',
      subcategoryCode: 'LAC-LEC',
      dateAdded: new Date('2026-01-01T00:00:00Z'),
      updatedDate: new Date('2026-01-02T00:00:00Z'),
      addedBy: 'a',
      modifiedBy: 'b',
    },
  };
}

function rejected(lineNumber: number): EvaluatedRow {
  return { lineNumber, raw: [], status: 'rejected', reasons: ['UPC inválido'] };
}

describe('deduplicateRows', () => {
  it('keeps the first row of a UPC and marks the repeated one as duplicate', () => {
    const result = deduplicateRows([
      valid(2, 1, '111111111111'),
      valid(3, 2, '222222222222'),
      valid(4, 1, '111111111111'),
    ]);

    expect(result.map((row) => row.status)).toEqual([
      'loaded',
      'loaded',
      'duplicate',
    ]);
    expect(result[2].duplicateOfLine).toBe(2);
    expect(result[2].reasons).toEqual(['UPC repetido de la línea 2']);
  });

  it('points every later copy to the original line', () => {
    const result = deduplicateRows([
      valid(2, 1, '111111111111'),
      valid(3, 1, '111111111111'),
      valid(4, 1, '111111111111'),
    ]);
    expect(result.map((row) => row.duplicateOfLine)).toEqual([undefined, 2, 2]);
  });

  it('loads both rows that share the source Id but have different UPCs', () => {
    const result = deduplicateRows([
      valid(2, 50, '111111111111'),
      valid(3, 50, '222222222222'),
    ]);
    expect(result.map((row) => row.status)).toEqual(['loaded', 'loaded']);
  });

  it('does not let a rejected row claim a UPC', () => {
    const result = deduplicateRows([rejected(2), valid(3, 1, '111111111111')]);
    expect(result.map((row) => row.status)).toEqual(['rejected', 'loaded']);
  });

  it('keeps the original order and does not mutate its input', () => {
    const input = [valid(2, 1, '111111111111'), valid(3, 2, '111111111111')];
    const result = deduplicateRows(input);
    expect(result.map((row) => row.lineNumber)).toEqual([2, 3]);
    expect(input[1].status).toBe('loaded');
  });
});
