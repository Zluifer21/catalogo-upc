import { Category } from '../catalog/category.entity';
import { Product } from '../catalog/product.entity';
import { SubCategory } from '../catalog/subcategory.entity';
import { ImportRow } from '../import/import-row.entity';
import { ImportRun } from '../import/import-run.entity';
import { User } from '../users/user.entity';
import { InitialSchema1765000000000 } from './migrations/1765000000000-InitialSchema';
import { AllowNullSourceId1765000000001 } from './migrations/1765000000001-AllowNullSourceId';

// Explicit lists (no globs) so they work the same under ts-node, Jest and dist.
export const ENTITIES = [
  Category,
  SubCategory,
  Product,
  User,
  ImportRun,
  ImportRow,
];

export const MIGRATIONS = [
  InitialSchema1765000000000,
  AllowNullSourceId1765000000001,
];
