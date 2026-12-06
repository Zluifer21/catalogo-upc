import { COLUMN, COLUMN_COUNT } from './types';

export interface NormalizedRow {
  fields: string[];
  /** True when at least one field differs from the original. */
  changed: boolean;
}

/**
 * Applies only the corrections that cannot change the meaning of the data:
 * trim every field and upper-case the category and subcategory codes.
 * Anything else, such as a malformed UPC, is left untouched on purpose.
 */
export function normalizeRow(fields: readonly string[]): NormalizedRow {
  const normalized = fields.map((field) => field.trim());

  // A row with the wrong number of columns is never reinterpreted.
  if (normalized.length === COLUMN_COUNT) {
    normalized[COLUMN.CATEGORY] = normalized[COLUMN.CATEGORY].toUpperCase();
    normalized[COLUMN.SUBCATEGORY] =
      normalized[COLUMN.SUBCATEGORY].toUpperCase();
  }

  return {
    fields: normalized,
    changed: normalized.some((value, index) => value !== fields[index]),
  };
}
