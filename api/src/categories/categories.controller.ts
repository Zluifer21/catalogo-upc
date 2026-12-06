import { Controller, Get, Param } from '@nestjs/common';
import { CategoriesService } from './categories.service';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list() {
    return this.categories.list();
  }

  @Get(':categoryCode/subcategories')
  listSubCategories(@Param('categoryCode') categoryCode: string) {
    return this.categories.listSubCategories(categoryCode.trim().toUpperCase());
  }
}
