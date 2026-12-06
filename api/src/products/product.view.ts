import type { Product } from '../catalog/product.entity';

/** What the API returns for a product; nothing else of the model leaves it. */
export interface ProductView {
  id: number;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  addedBy: string;
  updatedDate: string;
  modifiedBy: string;
}

/** ISO 8601 UTC without milliseconds, such as 2026-01-15T14:30:00Z. */
export function formatUtcSeconds(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** The current time truncated to seconds, so what is stored is what is returned. */
export function currentSecond(): Date {
  return new Date(Math.floor(Date.now() / 1000) * 1000);
}

export function toProductView(product: Product): ProductView {
  return {
    id: product.id,
    sourceId: product.sourceId,
    upcCode: product.upcCode,
    upcDescription: product.upcDescription,
    categoryCode: product.subCategory?.categoryCode ?? '',
    subCategoryCode: product.subcategoryCode,
    dateAdded: formatUtcSeconds(product.dateAdded),
    addedBy: product.addedBy,
    updatedDate: formatUtcSeconds(product.updatedDate),
    modifiedBy: product.modifiedBy,
  };
}

export interface ProductPage {
  items: ProductView[];
  total: number;
  page: number;
  pageSize: number;
}
