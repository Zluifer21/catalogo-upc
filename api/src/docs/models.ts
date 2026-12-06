import { ApiProperty } from '@nestjs/swagger';
import type {
  CategoryView,
  SubCategoryView,
} from '../categories/categories.service';
import type { HealthBody } from '../health/health.controller';
import type { ProductPage, ProductView } from '../products/product.view';

/*
 * Classes that only describe what the API returns. The services build plain
 * objects; these exist so the OpenAPI document has a schema for each response.
 * `implements` ties each one to the real type, and an integration test compares
 * their properties with real responses, so they cannot drift apart unnoticed.
 */

export class ErrorResponseDto {
  @ApiProperty({ example: 404 })
  statusCode!: number;

  @ApiProperty({
    example: 'Producto 99999 no encontrado',
    description: 'Mensaje en español. En validaciones puede ser una lista.',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message!: string | string[];

  @ApiProperty({ example: 'Not Found' })
  error!: string;

  @ApiProperty({
    example: '5523f203-1bad-4ad9-bba5-e57fcfe8f3e5',
    description: 'Identificador de la petición; también va en `X-Request-Id`.',
  })
  requestId!: string;
}

export class SessionUserDto {
  @ApiProperty({ example: 'admin@prueba.local' })
  email!: string;

  @ApiProperty({ enum: ['admin', 'manager'], example: 'admin' })
  role!: string;
}

export class LoginResponseDto {
  @ApiProperty({
    description:
      'JWT de la sesión. También se guarda en la cookie `access_token`; se ' +
      'devuelve para poder usarlo como `Authorization: Bearer` desde curl o Postman.',
  })
  accessToken!: string;

  @ApiProperty({ type: SessionUserDto })
  user!: SessionUserDto;
}

export class ProductDto implements ProductView {
  @ApiProperty({ example: 19 })
  id!: number;

  @ApiProperty({
    nullable: true,
    type: Number,
    example: 19,
    description:
      'Id que traía el producto en el CSV; vacío en los productos creados desde la API.',
  })
  sourceId!: number | null;

  @ApiProperty({
    example: '792428347651',
    description: '12 dígitos; se conservan los ceros iniciales.',
  })
  upcCode!: string;

  @ApiProperty({ example: 'Pan de Molde Integral 500 g' })
  upcDescription!: string;

  @ApiProperty({ example: 'PAN' })
  categoryCode!: string;

  @ApiProperty({ example: 'PAN-MOL' })
  subCategoryCode!: string;

  @ApiProperty({
    example: '2026-01-15T14:30:00Z',
    description: 'UTC, sin milisegundos.',
  })
  dateAdded!: string;

  @ApiProperty({ example: 'admin@prueba.local' })
  addedBy!: string;

  @ApiProperty({
    example: '2026-02-01T09:00:00Z',
    description: 'UTC, sin milisegundos.',
  })
  updatedDate!: string;

  @ApiProperty({ example: 'admin@prueba.local' })
  modifiedBy!: string;
}

export class ProductPageDto implements ProductPage {
  @ApiProperty({ type: [ProductDto] })
  items!: ProductDto[];

  @ApiProperty({
    example: 107,
    description: 'Productos que cumplen los filtros, sin paginar.',
  })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  pageSize!: number;
}

export class CategoryDto implements CategoryView {
  @ApiProperty({ example: 'PAN' })
  code!: string;
}

export class SubCategoryDto implements SubCategoryView {
  @ApiProperty({ example: 'PAN-MOL' })
  code!: string;

  @ApiProperty({ example: 'PAN' })
  categoryCode!: string;
}

export class HealthDto implements HealthBody {
  @ApiProperty({ enum: ['ok', 'error'], example: 'ok' })
  status!: 'ok' | 'error';

  @ApiProperty({ enum: ['up', 'down'], example: 'up' })
  database!: 'up' | 'down';
}
