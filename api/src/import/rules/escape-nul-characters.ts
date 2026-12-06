/**
 * The original fields are stored as jsonb for audit, and PostgreSQL cannot
 * store a NUL character there: it is replaced by its visible escape.
 */
export function escapeNulCharacters(fields: readonly string[]): string[] {
  return fields.map((field) => field.replaceAll('\u0000', '\\u0000'));
}
