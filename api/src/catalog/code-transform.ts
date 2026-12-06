import type { TransformFnParams } from 'class-transformer';

/** Trims text and writes it in capitals, as the CSV import does with codes. */
export function normalizeCode({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

/** Trims text; anything else is left for the validators to refuse. */
export function trimText({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}
