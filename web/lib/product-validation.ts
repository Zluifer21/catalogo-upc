import type { ProductInput } from './products-api';

export type ProductErrors = Partial<Record<keyof ProductInput, string>>;

export const UPC_LENGTH = 12;
export const UPC_PATTERN = /^[0-9]{12}$/;
export const MAX_DESCRIPTION_LENGTH = 200;

/** Cleans what the user typed: spaces around the text are never meaningful. */
export function cleanProductInput(input: ProductInput): ProductInput {
  return {
    upcCode: input.upcCode.trim(),
    upcDescription: input.upcDescription.trim(),
    categoryCode: input.categoryCode,
    subCategoryCode: input.subCategoryCode,
  };
}

/** Front-end checks before sending; the API repeats them and has the last word. */
export function validateProduct(input: ProductInput): ProductErrors {
  const { upcCode, upcDescription, categoryCode, subCategoryCode } =
    cleanProductInput(input);
  const errors: ProductErrors = {};

  if (!upcCode) errors.upcCode = 'El UPC es obligatorio.';
  else if (!UPC_PATTERN.test(upcCode)) {
    errors.upcCode = 'El UPC debe tener exactamente 12 dígitos.';
  }

  if (!upcDescription) errors.upcDescription = 'La descripción es obligatoria.';
  else if (upcDescription.length > MAX_DESCRIPTION_LENGTH) {
    errors.upcDescription = `La descripción no puede superar ${MAX_DESCRIPTION_LENGTH} caracteres.`;
  }

  if (!categoryCode) errors.categoryCode = 'La categoría es obligatoria.';
  if (!subCategoryCode) {
    errors.subCategoryCode = 'La subcategoría es obligatoria.';
  }
  return errors;
}
