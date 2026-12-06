import { EntityManager, In, ObjectLiteral } from 'typeorm';
import { Category } from '../catalog/category.entity';
import { Product } from '../catalog/product.entity';
import { SubCategory } from '../catalog/subcategory.entity';
import { chunk } from '../common/chunk';
import { ImportRow } from './import-row.entity';
import type { PersistedRow } from './import-summary';
import type { EvaluatedRow } from './rules/types';

/** Keeps every statement far below PostgreSQL's limit of bind parameters. */
const BATCH_SIZE = 500;

export const REASON_ALREADY_EXISTS = 'el producto ya existe en el catálogo';

export interface CatalogLoadResult {
  rows: PersistedRow[];
  categoriesCreated: number;
  subcategoriesCreated: number;
  productsCreated: number;
}

type LoadableRow = EvaluatedRow & {
  product: NonNullable<EvaluatedRow['product']>;
};

function isLoadable(row: EvaluatedRow): row is LoadableRow {
  return (
    row.product !== undefined &&
    (row.status === 'loaded' || row.status === 'normalized')
  );
}

/**
 * Inserts with ON CONFLICT DO NOTHING and returns only the rows that were
 * really created, so the caller can tell new records from existing ones.
 */
async function insertIgnoringConflicts(
  manager: EntityManager,
  entity: new () => ObjectLiteral,
  values: readonly ObjectLiteral[],
  returning: readonly string[],
): Promise<Record<string, unknown>[]> {
  const created: Record<string, unknown>[] = [];
  for (const batch of chunk(values, BATCH_SIZE)) {
    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(entity)
      .values(batch)
      .orIgnore()
      .returning([...returning])
      .execute();
    created.push(...(result.raw as Record<string, unknown>[]));
  }
  return created;
}

async function findExistingProductIds(
  manager: EntityManager,
  upcCodes: readonly string[],
): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  for (const batch of chunk(upcCodes, BATCH_SIZE)) {
    const products = await manager.find(Product, {
      select: { id: true, upcCode: true },
      where: { upcCode: In(batch) },
    });
    for (const product of products) ids.set(product.upcCode, product.id);
  }
  return ids;
}

/**
 * Loads categories, subcategories and products for the loadable rows and
 * decides the final status of every row. Products that already exist are
 * never overwritten: those rows end up as `existing`.
 */
export async function loadCatalog(
  manager: EntityManager,
  evaluated: readonly EvaluatedRow[],
): Promise<CatalogLoadResult> {
  const loadable = evaluated.filter(isLoadable);

  const categoryCodes = [
    ...new Set(loadable.map((row) => row.product.categoryCode)),
  ];
  const subcategories = new Map(
    loadable.map((row) => [
      row.product.subcategoryCode,
      row.product.categoryCode,
    ]),
  );

  const categoriesCreated = await insertIgnoringConflicts(
    manager,
    Category,
    categoryCodes.map((code) => ({ code })),
    ['code'],
  );
  const subcategoriesCreated = await insertIgnoringConflicts(
    manager,
    SubCategory,
    [...subcategories].map(([code, categoryCode]) => ({ code, categoryCode })),
    ['code'],
  );
  const productsCreated = await insertIgnoringConflicts(
    manager,
    Product,
    loadable.map(({ product }) => ({ ...product })),
    ['id', 'upcCode'],
  );

  const createdIds = new Map(
    productsCreated.map((raw) => [raw.upc_code as string, raw.id as number]),
  );
  const missingUpcs = loadable
    .map((row) => row.product.upcCode)
    .filter((upc) => !createdIds.has(upc));
  const existingIds = await findExistingProductIds(manager, missingUpcs);

  const rows = evaluated.map((row): PersistedRow => {
    const upc = row.product?.upcCode;
    const productId =
      upc === undefined
        ? null
        : (createdIds.get(upc) ?? existingIds.get(upc) ?? null);

    if (isLoadable(row) && !createdIds.has(row.product.upcCode)) {
      return {
        row,
        status: 'existing',
        reasons: [REASON_ALREADY_EXISTS],
        productId,
      };
    }
    return { row, status: row.status, reasons: row.reasons, productId };
  });

  return {
    rows,
    categoriesCreated: categoriesCreated.length,
    subcategoriesCreated: subcategoriesCreated.length,
    productsCreated: productsCreated.length,
  };
}

/** Records every CSV row, whatever its outcome, so nothing is ever lost. */
export async function saveImportRows(
  manager: EntityManager,
  runId: number,
  rows: readonly PersistedRow[],
): Promise<void> {
  for (const batch of chunk(rows, BATCH_SIZE)) {
    await manager.insert(
      ImportRow,
      batch.map(({ row, status, reasons, productId }) => ({
        runId,
        lineNumber: row.lineNumber,
        raw: row.raw,
        status,
        reasons,
        productId,
      })),
    );
  }
}
