import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { normalizeCode, trimText } from '../../catalog/code-transform';
import { MAX_LENGTH, UPC_PATTERN } from '../../catalog/product-rules';

/**
 * What a client may send to create or edit a product. Authors, dates and ids
 * are not here on purpose: the server sets them (D-09), and the global
 * ValidationPipe rejects any field that is not declared.
 *
 * With stopAtFirstError the checks run from the bottom decorator up, so
 * "required" is listed last and is the message a missing field gets.
 */
export class ProductInputDto {
  @ApiProperty({
    example: '792428347651',
    pattern: '^[0-9]{12}$',
    description:
      'Exactamente 12 dígitos, único en el catálogo. Se recortan los espacios de los extremos; los dígitos nunca se corrigen.',
  })
  @Matches(UPC_PATTERN, {
    message: 'upcCode debe tener exactamente 12 dígitos',
  })
  @IsString({ message: 'upcCode debe ser texto' })
  @IsNotEmpty({ message: 'upcCode es obligatorio' })
  @Transform(trimText)
  upcCode!: string;

  @ApiProperty({
    example: 'Pan de Molde Integral 500 g',
    maxLength: MAX_LENGTH.description,
  })
  @MaxLength(MAX_LENGTH.description, {
    message: `upcDescription no puede superar ${MAX_LENGTH.description} caracteres`,
  })
  @IsString({ message: 'upcDescription debe ser texto' })
  @IsNotEmpty({ message: 'upcDescription es obligatoria' })
  @Transform(trimText)
  upcDescription!: string;

  @ApiProperty({
    example: 'PAN',
    maxLength: MAX_LENGTH.category,
    description: 'Código de una categoría existente; se escribe en mayúsculas.',
  })
  @MaxLength(MAX_LENGTH.category, {
    message: `categoryCode no puede superar ${MAX_LENGTH.category} caracteres`,
  })
  @IsString({ message: 'categoryCode debe ser texto' })
  @IsNotEmpty({ message: 'categoryCode es obligatorio' })
  @Transform(normalizeCode)
  categoryCode!: string;

  @ApiProperty({
    example: 'PAN-MOL',
    maxLength: MAX_LENGTH.subcategory,
    description:
      'Código de una subcategoría existente que pertenezca a `categoryCode`.',
  })
  @MaxLength(MAX_LENGTH.subcategory, {
    message: `subCategoryCode no puede superar ${MAX_LENGTH.subcategory} caracteres`,
  })
  @IsString({ message: 'subCategoryCode debe ser texto' })
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio' })
  @Transform(normalizeCode)
  subCategoryCode!: string;
}
