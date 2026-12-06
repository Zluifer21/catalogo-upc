import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import type { Product } from '../catalog/product.entity';
import type { ListProductsQuery } from './dto/list-products.query';
import type { ProductInputDto } from './dto/product-input.dto';
import { escapeLikePattern, ProductsService } from './products.service';

const ADMIN: AuthenticatedUser = {
  id: 'u1',
  email: 'admin@prueba.local',
  role: 'admin',
};

const INPUT: ProductInputDto = {
  upcCode: '010433218194',
  upcDescription: 'Leche entera 1L',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

const STORED = {
  id: 7,
  sourceId: null,
  upcCode: '010433218194',
  upcDescription: 'Leche entera 1L',
  subcategoryCode: 'LAC-LEC',
  subCategory: { code: 'LAC-LEC', categoryCode: 'LAC' },
  dateAdded: new Date('2026-03-01T10:20:30Z'),
  updatedDate: new Date('2026-03-01T10:20:30Z'),
  addedBy: ADMIN.email,
  modifiedBy: ADMIN.email,
} as unknown as Product;

function uniqueViolation(constraint: string) {
  return Object.assign(new Error('duplicate key'), {
    code: '23505',
    constraint,
  });
}

function queryBuilderStub(rows: Product[], total: number) {
  const calls = {
    andWhere: [] as [string, Record<string, unknown>][],
    orderBy: [] as unknown[][],
    skip: undefined as number | undefined,
    take: undefined as number | undefined,
  };
  const qb: Record<string, unknown> = {};
  qb.innerJoinAndSelect = () => qb;
  qb.andWhere = (sql: string, params: Record<string, unknown>) => {
    calls.andWhere.push([sql, params]);
    return qb;
  };
  qb.orderBy = (...args: unknown[]) => (calls.orderBy.push(args), qb);
  qb.addOrderBy = (...args: unknown[]) => (calls.orderBy.push(args), qb);
  qb.skip = (value: number) => ((calls.skip = value), qb);
  qb.take = (value: number) => ((calls.take = value), qb);
  qb.getManyAndCount = () => Promise.resolve([rows, total]);
  return { qb, calls };
}

function build(
  options: {
    categoryExists?: boolean;
    subCategory?: { code: string; categoryCode: string } | null;
  } = {},
) {
  const manager = {
    existsBy: jest.fn().mockResolvedValue(options.categoryExists ?? true),
    findOne: jest
      .fn()
      .mockResolvedValue(
        options.subCategory === undefined
          ? { code: 'LAC-LEC', categoryCode: 'LAC' }
          : options.subCategory,
      ),
  };
  const repo = {
    manager,
    insert: jest.fn().mockResolvedValue({ identifiers: [{ id: 7 }] }),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
    findOne: jest.fn().mockResolvedValue(STORED),
    createQueryBuilder: jest.fn(),
  };
  const service = new ProductsService(repo as unknown as Repository<Product>);
  return { service, repo, manager };
}

describe('ProductsService.create', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-01T10:20:30.987Z'));
  });
  afterEach(() => jest.useRealTimers());

  it('sets the author and the dates itself, with no source id', async () => {
    const { service, repo } = build();
    await service.create(INPUT, ADMIN);

    expect(repo.insert).toHaveBeenCalledWith({
      sourceId: null,
      upcCode: '010433218194',
      upcDescription: 'Leche entera 1L',
      subcategoryCode: 'LAC-LEC',
      dateAdded: new Date('2026-03-01T10:20:30.000Z'),
      updatedDate: new Date('2026-03-01T10:20:30.000Z'),
      addedBy: 'admin@prueba.local',
      modifiedBy: 'admin@prueba.local',
    });
  });

  it('returns the created product', async () => {
    const { service } = build();
    expect(await service.create(INPUT, ADMIN)).toMatchObject({
      id: 7,
      categoryCode: 'LAC',
      dateAdded: '2026-03-01T10:20:30Z',
    });
  });

  it('answers 409 when the database refuses the repeated UPC', async () => {
    const { service, repo } = build();
    repo.insert.mockRejectedValue(uniqueViolation('uq_products_upc_code'));
    await expect(service.create(INPUT, ADMIN)).rejects.toThrow(
      new ConflictException('El código UPC 010433218194 ya existe'),
    );
  });

  it('does not turn another unique violation into a UPC conflict', async () => {
    const { service, repo } = build();
    const other = uniqueViolation('some_other_constraint');
    repo.insert.mockRejectedValue(other);
    await expect(service.create(INPUT, ADMIN)).rejects.toBe(other);
  });

  it('lets unexpected errors through untouched', async () => {
    const { service, repo } = build();
    const failure = new Error('connection lost');
    repo.insert.mockRejectedValue(failure);
    await expect(service.create(INPUT, ADMIN)).rejects.toBe(failure);
  });

  it.each([
    [
      'category does not exist',
      { categoryExists: false },
      'La categoría LAC no existe',
    ],
    [
      'subcategory does not exist',
      { subCategory: null },
      'La subcategoría LAC-LEC no existe',
    ],
    [
      'subcategory belongs to another category',
      { subCategory: { code: 'LAC-LEC', categoryCode: 'BEB' } },
      'La subcategoría LAC-LEC no pertenece a la categoría LAC',
    ],
  ])(
    'answers 400 when the %s, and inserts nothing',
    async (_n, options, message) => {
      const { service, repo } = build(options);
      await expect(service.create(INPUT, ADMIN)).rejects.toThrow(
        new BadRequestException(message),
      );
      expect(repo.insert).not.toHaveBeenCalled();
    },
  );
});

describe('ProductsService.update', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-04-02T09:00:00.500Z'));
  });
  afterEach(() => jest.useRealTimers());

  it('changes only the editable columns and the modification data', async () => {
    const { service, repo } = build();
    await service.update(7, INPUT, { ...ADMIN, email: 'otro@prueba.local' });

    expect(repo.update).toHaveBeenCalledWith(7, {
      upcCode: '010433218194',
      upcDescription: 'Leche entera 1L',
      subcategoryCode: 'LAC-LEC',
      updatedDate: new Date('2026-04-02T09:00:00.000Z'),
      modifiedBy: 'otro@prueba.local',
    });
  });

  it('never touches dateAdded, addedBy, sourceId or id', async () => {
    const { service, repo } = build();
    await service.update(7, INPUT, ADMIN);
    const [[, changes]] = repo.update.mock.calls as [[number, object]];
    for (const column of ['dateAdded', 'addedBy', 'sourceId', 'id']) {
      expect(changes).not.toHaveProperty(column);
    }
  });

  it('answers 404 for a product that does not exist', async () => {
    const { service, repo } = build();
    repo.findOne.mockResolvedValue(null);
    await expect(service.update(99, INPUT, ADMIN)).rejects.toThrow(
      new NotFoundException('El producto 99 no existe'),
    );
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('answers 404 when the product disappears while editing', async () => {
    const { service, repo } = build();
    repo.update.mockResolvedValue({ affected: 0 });
    await expect(service.update(7, INPUT, ADMIN)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('answers 409 for the UPC of another product', async () => {
    const { service, repo } = build();
    repo.update.mockRejectedValue(uniqueViolation('uq_products_upc_code'));
    await expect(service.update(7, INPUT, ADMIN)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('answers 400 for a subcategory of another category and updates nothing', async () => {
    const { service, repo } = build({
      subCategory: { code: 'LAC-LEC', categoryCode: 'BEB' },
    });
    await expect(service.update(7, INPUT, ADMIN)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.update).not.toHaveBeenCalled();
  });
});

describe('ProductsService.get and remove', () => {
  it('answers 404 with a clear message', async () => {
    const { service, repo } = build();
    repo.findOne.mockResolvedValue(null);
    await expect(service.get(999)).rejects.toThrow('El producto 999 no existe');
  });

  it('answers 404 without querying for an id beyond the integer range', async () => {
    const { service, repo } = build();
    await expect(service.get(2_147_483_648)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(repo.findOne).not.toHaveBeenCalled();
  });

  it('removes an existing product', async () => {
    const { service, repo } = build();
    await service.remove(7);
    expect(repo.delete).toHaveBeenCalledWith(7);
  });

  it('answers 404 when there is nothing to remove', async () => {
    const { service, repo } = build();
    repo.delete.mockResolvedValue({ affected: 0 });
    await expect(service.remove(7)).rejects.toThrow('El producto 7 no existe');
  });
});

describe('ProductsService.list', () => {
  function listWith(query: Partial<ListProductsQuery>) {
    const { service, repo } = build();
    const stub = queryBuilderStub([STORED], 107);
    repo.createQueryBuilder.mockReturnValue(stub.qb);
    const full: ListProductsQuery = { page: 1, pageSize: 20, ...query };
    return { result: service.list(full), calls: stub.calls };
  }

  it('returns the page with the total', async () => {
    const { result } = listWith({});
    expect(await result).toMatchObject({ total: 107, page: 1, pageSize: 20 });
  });

  it('skips the rows of the previous pages', async () => {
    const { result, calls } = listWith({ page: 3, pageSize: 50 });
    await result;
    expect(calls.skip).toBe(100);
    expect(calls.take).toBe(50);
  });

  it('orders by last modification and breaks ties by id', async () => {
    const { result, calls } = listWith({});
    await result;
    expect(calls.orderBy).toEqual([
      ['p.updatedDate', 'DESC'],
      ['p.id', 'DESC'],
    ]);
  });

  it('adds no filter when none is given', async () => {
    const { result, calls } = listWith({});
    await result;
    expect(calls.andWhere).toEqual([]);
  });

  it('searches the text with literal wildcards', async () => {
    const { result, calls } = listWith({ q: '100%_ok\\' });
    await result;
    expect(calls.andWhere[0][1]).toEqual({ pattern: '%100\\%\\_ok\\\\%' });
  });

  it('combines every filter', async () => {
    const { result, calls } = listWith({
      q: 'leche',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      upcCode: '010433218194',
    });
    await result;
    expect(calls.andWhere.map(([, params]) => params)).toEqual([
      { pattern: '%leche%' },
      { categoryCode: 'LAC' },
      { subCategoryCode: 'LAC-LEC' },
      { upcCode: '010433218194' },
    ]);
  });
});

describe('escapeLikePattern', () => {
  it.each([
    ['100%', '100\\%'],
    ['a_b', 'a\\_b'],
    ['a\\b', 'a\\\\b'],
    ['leche', 'leche'],
  ])('escapes %s', (text, escaped) => {
    expect(escapeLikePattern(text)).toBe(escaped);
  });
});
