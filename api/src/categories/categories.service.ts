import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../catalog/category.entity';
import { SubCategory } from '../catalog/subcategory.entity';

export interface CategoryView {
  code: string;
}

export interface SubCategoryView {
  code: string;
  categoryCode: string;
}

/** Read-only access to the classification used by the product form. */
@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(SubCategory)
    private readonly subCategories: Repository<SubCategory>,
  ) {}

  async list(): Promise<CategoryView[]> {
    const rows = await this.categories.find({ order: { code: 'ASC' } });
    return rows.map(({ code }) => ({ code }));
  }

  async listSubCategories(categoryCode: string): Promise<SubCategoryView[]> {
    if (!(await this.categories.existsBy({ code: categoryCode }))) {
      throw new NotFoundException(`La categoría ${categoryCode} no existe`);
    }
    const rows = await this.subCategories.find({
      where: { categoryCode },
      order: { code: 'ASC' },
    });
    return rows.map(({ code, categoryCode: owner }) => ({
      code,
      categoryCode: owner,
    }));
  }
}
