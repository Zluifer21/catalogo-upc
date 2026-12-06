import type { ImportRowStatus } from './import-row.entity';
import type { EvaluatedRow } from './rules/types';

/** A row after persistence: its final status and the product it points to. */
export interface PersistedRow {
  row: EvaluatedRow;
  status: ImportRowStatus;
  reasons: string[];
  productId: number | null;
}

export interface FlaggedRow {
  lineNumber: number;
  status: 'rejected' | 'duplicate';
  reasons: string[];
}

export interface CreatedCounts {
  categories: number;
  subcategories: number;
  products: number;
  users: number;
}

export interface ImportSummary {
  runId: number;
  rowsRead: number;
  /** Rows that created a product, including the normalized ones. */
  loaded: number;
  normalized: number;
  /** Rows whose product was already in the catalog. */
  existing: number;
  duplicate: number;
  rejected: number;
  created: CreatedCounts;
  /** Rejected and duplicate rows, with the reason of each. */
  flaggedRows: FlaggedRow[];
}

function countStatus(rows: readonly PersistedRow[], status: ImportRowStatus) {
  return rows.filter((row) => row.status === status).length;
}

export function buildSummary(
  runId: number,
  rows: readonly PersistedRow[],
  created: CreatedCounts,
): ImportSummary {
  const normalized = countStatus(rows, 'normalized');
  const flaggedRows = rows
    .filter(
      (row): row is PersistedRow & { status: FlaggedRow['status'] } =>
        row.status === 'rejected' || row.status === 'duplicate',
    )
    .map((row) => ({
      lineNumber: row.row.lineNumber,
      status: row.status,
      reasons: row.reasons,
    }));

  return {
    runId,
    rowsRead: rows.length,
    loaded: countStatus(rows, 'loaded') + normalized,
    normalized,
    existing: countStatus(rows, 'existing'),
    duplicate: countStatus(rows, 'duplicate'),
    rejected: countStatus(rows, 'rejected'),
    created,
    flaggedRows,
  };
}
