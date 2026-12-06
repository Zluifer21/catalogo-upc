import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Category } from '../src/catalog/category.entity';
import { Product } from '../src/catalog/product.entity';
import { SubCategory } from '../src/catalog/subcategory.entity';
import { ImportService } from '../src/import/import.service';
import { SeedUsersService } from '../src/users/seed-users.service';
import { createTestDatabase, type TestDatabase } from './support/test-database';

const SEED_ENV = {
  SEED_ADMIN_EMAIL: 'admin@prueba.local',
  SEED_ADMIN_PASSWORD: 'Admin123!',
  SEED_MANAGER_EMAIL: 'manager@prueba.local',
  SEED_MANAGER_PASSWORD: 'Manager123!',
};

const FIELDS = [
  '1',
  'Leche',
  '111111111111',
  'LAC',
  'LAC-LEC',
  '2026-01-19T13:52:50Z',
  '2026-01-31T14:36:50Z',
  'a',
  'b',
];

describe('Catalog hierarchy through the entity relations', () => {
  let database: TestDatabase;
  let dataSource: DataSource;

  beforeAll(async () => {
    database = await createTestDatabase();
    dataSource = database.dataSource;

    const seedUsers = new SeedUsersService(new ConfigService(SEED_ENV));
    await new ImportService(dataSource, seedUsers).importRows([
      { lineNumber: 2, fields: FIELDS },
      {
        lineNumber: 3,
        fields: [
          '2',
          'Yogur',
          '222222222222',
          'LAC',
          'LAC-YOG',
          ...FIELDS.slice(5),
        ],
      },
      {
        lineNumber: 4,
        fields: [
          '3',
          'Agua',
          '333333333333',
          'BEB',
          'BEB-AGU',
          ...FIELDS.slice(5),
        ],
      },
    ]);
  }, 60_000);

  afterAll(async () => {
    await database.drop();
  }, 60_000);

  it('lists the subcategories of a category', async () => {
    const category = await dataSource.getRepository(Category).findOneOrFail({
      where: { code: 'LAC' },
      relations: { subCategories: true },
    });

    expect(category.subCategories?.map((sub) => sub.code).sort()).toEqual([
      'LAC-LEC',
      'LAC-YOG',
    ]);
  });

  it('reaches the products and the category from a subcategory', async () => {
    const subCategory = await dataSource
      .getRepository(SubCategory)
      .findOneOrFail({
        where: { code: 'LAC-LEC' },
        relations: { category: true, products: true },
      });

    expect(subCategory.category?.code).toBe('LAC');
    expect(subCategory.products?.map((product) => product.upcCode)).toEqual([
      '111111111111',
    ]);
  });

  it('gives every product exactly one subcategory', async () => {
    const products = await dataSource.getRepository(Product).find({
      relations: { subCategory: { category: true } },
      order: { id: 'ASC' },
    });

    expect(
      products.map((p) => [
        p.upcCode,
        p.subCategory?.code,
        p.subCategory?.category?.code,
      ]),
    ).toEqual([
      ['111111111111', 'LAC-LEC', 'LAC'],
      ['222222222222', 'LAC-YOG', 'LAC'],
      ['333333333333', 'BEB-AGU', 'BEB'],
    ]);
  });
});
