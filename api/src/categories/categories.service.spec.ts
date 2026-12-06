import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { Category } from '../catalog/category.entity';
import type { SubCategory } from '../catalog/subcategory.entity';
import { CategoriesService } from './categories.service';

function build(options: { exists?: boolean } = {}) {
  const categories = {
    find: jest.fn().mockResolvedValue([{ code: 'BEB' }, { code: 'LAC' }]),
    existsBy: jest.fn().mockResolvedValue(options.exists ?? true),
  };
  const subCategories = {
    find: jest
      .fn()
      .mockResolvedValue([
        { code: 'LAC-LEC', categoryCode: 'LAC', category: { code: 'LAC' } },
      ]),
  };
  const service = new CategoriesService(
    categories as unknown as Repository<Category>,
    subCategories as unknown as Repository<SubCategory>,
  );
  return { service, categories, subCategories };
}

describe('CategoriesService', () => {
  it('lists categories ordered by code, exposing only the code', async () => {
    const { service, categories } = build();
    expect(await service.list()).toEqual([{ code: 'BEB' }, { code: 'LAC' }]);
    expect(categories.find).toHaveBeenCalledWith({ order: { code: 'ASC' } });
  });

  it('lists only the subcategories of the category, without internals', async () => {
    const { service, subCategories } = build();
    expect(await service.listSubCategories('LAC')).toEqual([
      { code: 'LAC-LEC', categoryCode: 'LAC' },
    ]);
    expect(subCategories.find).toHaveBeenCalledWith({
      where: { categoryCode: 'LAC' },
      order: { code: 'ASC' },
    });
  });

  it('answers 404 for a category that does not exist', async () => {
    const { service, subCategories } = build({ exists: false });
    await expect(service.listSubCategories('XXX')).rejects.toThrow(
      new NotFoundException('La categoría XXX no existe'),
    );
    expect(subCategories.find).not.toHaveBeenCalled();
  });
});
