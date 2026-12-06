import { deduplicateRows } from './deduplicate-rows';
import { normalizeRow } from './normalize-row';
import type { EvaluatedRow, RawRow } from './types';
import { validateRow } from './validate-row';

/** Runs normalization, validation and deduplication over the whole file. */
export function evaluateRows(rows: readonly RawRow[]): EvaluatedRow[] {
  const evaluated = rows.map((row): EvaluatedRow => {
    const normalized = normalizeRow(row.fields);
    const result = validateRow(normalized.fields);

    if (!result.valid) {
      return {
        lineNumber: row.lineNumber,
        raw: row.fields,
        status: 'rejected',
        reasons: result.reasons,
      };
    }

    return {
      lineNumber: row.lineNumber,
      raw: row.fields,
      status: normalized.changed ? 'normalized' : 'loaded',
      reasons: [],
      product: result.product,
    };
  });

  return deduplicateRows(evaluated);
}
