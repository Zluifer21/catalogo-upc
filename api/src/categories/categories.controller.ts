import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { ApiErrors, ApiSession } from '../docs/decorators';
import { CategoryDto, SubCategoryDto } from '../docs/models';
import { API_TAGS } from '../docs/setup-docs';
import { CategoriesService } from './categories.service';

@ApiTags(API_TAGS.categories)
@ApiSession()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @ApiOperation({
    summary: 'Listar categorías',
    description: 'Ordenadas por código.',
  })
  @ApiOkResponse({ type: [CategoryDto] })
  @Get()
  list() {
    return this.categories.list();
  }

  @ApiOperation({
    summary: 'Listar las subcategorías de una categoría',
    description: 'Alimenta el segundo selector del formulario de producto.',
  })
  @ApiParam({
    name: 'categoryCode',
    example: 'PAN',
    description: 'Código de la categoría; no distingue mayúsculas.',
  })
  @ApiOkResponse({ type: [SubCategoryDto] })
  @ApiErrors(404)
  @Get(':categoryCode/subcategories')
  listSubCategories(@Param('categoryCode') categoryCode: string) {
    return this.categories.listSubCategories(categoryCode.trim().toUpperCase());
  }
}
