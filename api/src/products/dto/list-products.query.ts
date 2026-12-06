import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { normalizeCode, trimText } from '../../catalog/code-transform';
import {
  MAX_INTEGER,
  MAX_LENGTH,
  UPC_PATTERN,
} from '../../catalog/product-rules';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
const MAX_SEARCH_LENGTH = 100;

/** Query string of GET /products: pagination, text search and filters. */
export class ListProductsQuery {
  @Max(MAX_INTEGER, { message: 'page es demasiado grande' })
  @Min(1, { message: 'page debe ser un entero mayor o igual que 1' })
  @IsInt({ message: 'page debe ser un entero mayor o igual que 1' })
  @Type(() => Number)
  page: number = 1;

  @Max(MAX_PAGE_SIZE, {
    message: `pageSize debe estar entre 1 y ${MAX_PAGE_SIZE}`,
  })
  @Min(1, { message: `pageSize debe estar entre 1 y ${MAX_PAGE_SIZE}` })
  @IsInt({ message: `pageSize debe estar entre 1 y ${MAX_PAGE_SIZE}` })
  @Type(() => Number)
  pageSize: number = DEFAULT_PAGE_SIZE;

  @IsOptional()
  @MaxLength(MAX_SEARCH_LENGTH, {
    message: `q no puede superar ${MAX_SEARCH_LENGTH} caracteres`,
  })
  @IsString({ message: 'q debe ser texto' })
  @Transform(trimText)
  q?: string;

  @IsOptional()
  @MaxLength(MAX_LENGTH.category, {
    message: 'categoryCode es demasiado largo',
  })
  @IsString({ message: 'categoryCode debe ser texto' })
  @Transform(normalizeCode)
  categoryCode?: string;

  @IsOptional()
  @MaxLength(MAX_LENGTH.subcategory, {
    message: 'subCategoryCode es demasiado largo',
  })
  @IsString({ message: 'subCategoryCode debe ser texto' })
  @Transform(normalizeCode)
  subCategoryCode?: string;

  @IsOptional()
  @Matches(UPC_PATTERN, {
    message: 'upcCode debe tener exactamente 12 dígitos',
  })
  @IsString({ message: 'upcCode debe ser texto' })
  @Transform(trimText)
  upcCode?: string;
}
