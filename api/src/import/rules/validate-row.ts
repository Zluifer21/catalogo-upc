import { COLUMN, COLUMN_COUNT, type ValidProduct } from './types';

/** Messages shown to the user in the import summary and stored per row. */
export const REASONS = {
  NUL_CHARACTER: 'contiene un carácter nulo',
  WRONG_COLUMN_COUNT: 'número de columnas incorrecto',
  INVALID_ID: 'Id inválido',
  EMPTY_DESCRIPTION: 'descripción vacía',
  INVALID_UPC: 'UPC inválido',
  EMPTY_CATEGORY: 'categoría vacía',
  CATEGORY_WITH_HYPHEN: 'el código de categoría no puede contener guion',
  EMPTY_SUBCATEGORY: 'subcategoría vacía',
  SUBCATEGORY_NOT_IN_CATEGORY: 'la subcategoría no pertenece a la categoría',
  EMPTY_ADDED_BY: 'autor del alta vacío',
  EMPTY_MODIFIED_BY: 'autor de la modificación vacío',
  INVALID_DATE_ADDED: 'fecha de alta inválida',
  INVALID_UPDATED_DATE: 'fecha de modificación inválida',
  UPDATED_BEFORE_ADDED: 'la modificación es anterior al alta',
  DESCRIPTION_TOO_LONG: 'descripción demasiado larga',
  CATEGORY_TOO_LONG: 'código de categoría demasiado largo',
  SUBCATEGORY_TOO_LONG: 'código de subcategoría demasiado largo',
  AUTHOR_TOO_LONG: 'nombre de autor demasiado largo',
} as const;

/** Column sizes of the database schema; a longer value would abort the load. */
const MAX_LENGTH = {
  description: 200,
  category: 20,
  subcategory: 30,
  author: 100,
} as const;

const MAX_INTEGER = 2_147_483_647;
const UPC_PATTERN = /^[0-9]{12}$/;
const ID_PATTERN = /^[0-9]{1,10}$/;
const ISO_UTC_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;

export type ValidationResult =
  { valid: true; product: ValidProduct } | { valid: false; reasons: string[] };

/** Parses `YYYY-MM-DDTHH:mm:ssZ` and rejects dates that do not exist. */
function parseIsoUtc(value: string): Date | null {
  const match = ISO_UTC_PATTERN.exec(value);
  if (!match) return null;

  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);

  const isReal =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second;
  return isReal ? date : null;
}

/**
 * Validates an already normalized row. Collects every problem found so the
 * quarantine record explains the whole row, except when the column count is
 * wrong: then the fields cannot be trusted and the row is not interpreted.
 */
export function validateRow(fields: readonly string[]): ValidationResult {
  // PostgreSQL cannot store a NUL character, so it would abort the whole load.
  if (fields.some((field) => field.includes('\u0000'))) {
    return { valid: false, reasons: [REASONS.NUL_CHARACTER] };
  }

  if (fields.length !== COLUMN_COUNT) {
    return { valid: false, reasons: [REASONS.WRONG_COLUMN_COUNT] };
  }

  const reasons: string[] = [];
  const id = fields[COLUMN.ID];
  const description = fields[COLUMN.DESCRIPTION];
  const upc = fields[COLUMN.UPC];
  const category = fields[COLUMN.CATEGORY];
  const subcategory = fields[COLUMN.SUBCATEGORY];
  const addedBy = fields[COLUMN.ADDED_BY];
  const modifiedBy = fields[COLUMN.MODIFIED_BY];

  if (!ID_PATTERN.test(id) || Number(id) > MAX_INTEGER) {
    reasons.push(REASONS.INVALID_ID);
  }

  if (description === '') reasons.push(REASONS.EMPTY_DESCRIPTION);
  else if (description.length > MAX_LENGTH.description) {
    reasons.push(REASONS.DESCRIPTION_TOO_LONG);
  }

  if (!UPC_PATTERN.test(upc)) reasons.push(REASONS.INVALID_UPC);

  if (category === '') reasons.push(REASONS.EMPTY_CATEGORY);
  else if (category.length > MAX_LENGTH.category) {
    reasons.push(REASONS.CATEGORY_TOO_LONG);
  }

  if (subcategory === '') reasons.push(REASONS.EMPTY_SUBCATEGORY);
  else if (subcategory.length > MAX_LENGTH.subcategory) {
    reasons.push(REASONS.SUBCATEGORY_TOO_LONG);
  }

  // A category code never contains a hyphen, so the part of a subcategory code
  // before its first hyphen identifies its category without ambiguity.
  if (category.includes('-')) reasons.push(REASONS.CATEGORY_WITH_HYPHEN);

  // A subcategory belongs to the category whose code is the prefix of its own.
  if (
    category !== '' &&
    subcategory !== '' &&
    !subcategory.startsWith(`${category}-`)
  ) {
    reasons.push(REASONS.SUBCATEGORY_NOT_IN_CATEGORY);
  }

  if (addedBy === '') reasons.push(REASONS.EMPTY_ADDED_BY);
  if (modifiedBy === '') reasons.push(REASONS.EMPTY_MODIFIED_BY);
  if (
    addedBy.length > MAX_LENGTH.author ||
    modifiedBy.length > MAX_LENGTH.author
  ) {
    reasons.push(REASONS.AUTHOR_TOO_LONG);
  }

  const dateAdded = parseIsoUtc(fields[COLUMN.DATE_ADDED]);
  const updatedDate = parseIsoUtc(fields[COLUMN.UPDATED_DATE]);
  if (!dateAdded) reasons.push(REASONS.INVALID_DATE_ADDED);
  if (!updatedDate) reasons.push(REASONS.INVALID_UPDATED_DATE);
  if (dateAdded && updatedDate && updatedDate < dateAdded) {
    reasons.push(REASONS.UPDATED_BEFORE_ADDED);
  }

  if (reasons.length > 0 || !dateAdded || !updatedDate) {
    return { valid: false, reasons };
  }

  return {
    valid: true,
    product: {
      sourceId: Number(id),
      upcDescription: description,
      upcCode: upc,
      categoryCode: category,
      subcategoryCode: subcategory,
      dateAdded,
      updatedDate,
      addedBy,
      modifiedBy,
    },
  };
}
