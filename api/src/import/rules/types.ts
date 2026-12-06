/** Zero-based position of each column in a CSV row. */
export const COLUMN = {
  ID: 0,
  DESCRIPTION: 1,
  UPC: 2,
  CATEGORY: 3,
  SUBCATEGORY: 4,
  DATE_ADDED: 5,
  UPDATED_DATE: 6,
  ADDED_BY: 7,
  MODIFIED_BY: 8,
} as const;

export const COLUMN_COUNT = 9;

/** A CSV record exactly as read from the file. */
export interface RawRow {
  /** Line in the file; the header is line 1. */
  lineNumber: number;
  fields: string[];
}

/** A row that passed every validation rule, ready to become a product. */
export interface ValidProduct {
  sourceId: number;
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subcategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

/** Outcome of evaluating a row; `existing` is decided later, when persisting. */
export type RowStatus = 'loaded' | 'normalized' | 'rejected' | 'duplicate';

export interface EvaluatedRow {
  lineNumber: number;
  /** Original fields, before normalization. */
  raw: string[];
  status: RowStatus;
  reasons: string[];
  /** Present when the row is valid (`loaded`, `normalized` or `duplicate`). */
  product?: ValidProduct;
  /** For `duplicate` rows: the line of the first row with the same UPC. */
  duplicateOfLine?: number;
}
