import type { EvaluatedRow } from './types';

/**
 * Marks as duplicates the valid rows whose UPC already appeared in an earlier
 * valid row: the first row wins and the others point to its line. Rows that
 * were rejected never claim a UPC. Two rows sharing the source Id but with
 * different UPCs are different products and are both kept.
 */
export function deduplicateRows(rows: readonly EvaluatedRow[]): EvaluatedRow[] {
  const firstLineByUpc = new Map<string, number>();

  return rows.map((row) => {
    if (!row.product) return row;

    const firstLine = firstLineByUpc.get(row.product.upcCode);
    if (firstLine === undefined) {
      firstLineByUpc.set(row.product.upcCode, row.lineNumber);
      return row;
    }

    return {
      ...row,
      status: 'duplicate',
      reasons: [`UPC repetido de la línea ${firstLine}`],
      duplicateOfLine: firstLine,
    };
  });
}
