import { deduplicateRows } from './deduplicate-rows';
import { escapeNulCharacters } from './escape-nul-characters';
import { normalizeRow } from './normalize-row';
import type { EvaluatedRow, RawRow } from './types';
import { validateRow } from './validate-row';

/** Runs normalization, validation and deduplication over the whole file. */
export function evaluateRows(rows: readonly RawRow[]): EvaluatedRow[] {
  const evaluated = rows.map((row): EvaluatedRow => {
    const raw = escapeNulCharacters(row.fields);
    const normalized = normalizeRow(row.fields);
    const result = validateRow(normalized.fields);

    if (!result.valid) {
      return {
        lineNumber: row.lineNumber,
        raw,
        status: 'rejected',
        reasons: result.reasons,
      };
    }

    return {
      lineNumber: row.lineNumber,
      raw,
      status: normalized.changed ? 'normalized' : 'loaded',
      reasons: [],
      product: result.product,
    };
  });

  return deduplicateRows(evaluated);
}
