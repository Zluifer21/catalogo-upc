/**
 * Rules for the product fields, shared by the CSV import and the API so the
 * two can never disagree about what a valid product is. The sizes match the
 * columns of the database schema.
 */
export const UPC_PATTERN = /^[0-9]{12}$/;

export const MAX_LENGTH = {
  description: 200,
  category: 20,
  subcategory: 30,
  author: 100,
} as const;

/** Largest value of a PostgreSQL `integer` column. */
export const MAX_INTEGER = 2_147_483_647;
