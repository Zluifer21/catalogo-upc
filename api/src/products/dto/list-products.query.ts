import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({ required: false, minimum: 1, default: 1 })
  @Max(MAX_INTEGER, { message: 'page es demasiado grande' })
  @Min(1, { message: 'page debe ser un entero mayor o igual que 1' })
  @IsInt({ message: 'page debe ser un entero mayor o igual que 1' })
  @Type(() => Number)
  page: number = 1;

  @ApiProperty({
    required: false,
    minimum: 1,
    maximum: MAX_PAGE_SIZE,
    default: DEFAULT_PAGE_SIZE,
  })
  @Max(MAX_PAGE_SIZE, {
    message: `pageSize debe estar entre 1 y ${MAX_PAGE_SIZE}`,
  })
  @Min(1, { message: `pageSize debe estar entre 1 y ${MAX_PAGE_SIZE}` })
  @IsInt({ message: `pageSize debe estar entre 1 y ${MAX_PAGE_SIZE}` })
  @Type(() => Number)
  pageSize: number = DEFAULT_PAGE_SIZE;

  @ApiPropertyOptional({
    maxLength: MAX_SEARCH_LENGTH,
    description: 'Texto a buscar en la descripción y en el UPC.',
    example: 'pan',
  })
  @IsOptional()
  @MaxLength(MAX_SEARCH_LENGTH, {
    message: `q no puede superar ${MAX_SEARCH_LENGTH} caracteres`,
  })
  @IsString({ message: 'q debe ser texto' })
  @Transform(trimText)
  q?: string;

  @ApiPropertyOptional({ example: 'PAN', description: 'Filtra por categoría.' })
  @IsOptional()
  @MaxLength(MAX_LENGTH.category, {
    message: 'categoryCode es demasiado largo',
  })
  @IsString({ message: 'categoryCode debe ser texto' })
  @Transform(normalizeCode)
  categoryCode?: string;

  @ApiPropertyOptional({
    example: 'PAN-MOL',
    description: 'Filtra por subcategoría.',
  })
  @IsOptional()
  @MaxLength(MAX_LENGTH.subcategory, {
    message: 'subCategoryCode es demasiado largo',
  })
  @IsString({ message: 'subCategoryCode debe ser texto' })
  @Transform(normalizeCode)
  subCategoryCode?: string;

  @ApiPropertyOptional({
    example: '792428347651',
    description: 'Filtra por UPC exacto (12 dígitos).',
  })
  @IsOptional()
  @Matches(UPC_PATTERN, {
    message: 'upcCode debe tener exactamente 12 dígitos',
  })
  @IsString({ message: 'upcCode debe ser texto' })
  @Transform(trimText)
  upcCode?: string;
}
