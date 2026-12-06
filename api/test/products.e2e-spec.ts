import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { REPO_ROOT } from '../src/config/env-file';
import { ImportService } from '../src/import/import.service';
import { SeedUsersService } from '../src/users/seed-users.service';
import {
  ADMIN,
  cookieOf,
  createTestApp,
  CSRF,
  login,
  MANAGER,
  type TestApp,
} from './support/test-app';
import { createTestDatabase, type TestDatabase } from './support/test-database';

const CSV_PATH = join(REPO_ROOT, 'data', 'productos.csv');
const SEED_ENV = {
  SEED_ADMIN_EMAIL: ADMIN.email,
  SEED_ADMIN_PASSWORD: ADMIN.password,
  SEED_MANAGER_EMAIL: MANAGER.email,
  SEED_MANAGER_PASSWORD: MANAGER.password,
};
const ISO_SECONDS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const CONTRACT_FIELDS = [
  'addedBy',
  'categoryCode',
  'dateAdded',
  'id',
  'modifiedBy',
  'sourceId',
  'subCategoryCode',
  'upcCode',
  'upcDescription',
  'updatedDate',
];

interface ProductBody {
  id: number;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  addedBy: string;
  updatedDate: string;
  modifiedBy: string;
}
interface PageBody {
  items: ProductBody[];
  total: number;
  page: number;
  pageSize: number;
}
interface ErrorBody {
  statusCode: number;
  message: string | string[];
  requestId: string;
  detail?: string;
}

const VALID = {
  upcCode: '012345678905',
  upcDescription: 'Producto de prueba',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

describe('Products API (integration)', () => {
  let database: TestDatabase;
  let dataSource: DataSource;
  let app: TestApp;
  let adminCookie: string;
  let managerCookie: string;
  let importer: ImportService;

  const server = () => app.getHttpServer();
  const asAdmin = {
    get: (url: string) => request(server()).get(url).set('Cookie', adminCookie),
    post: (url: string, body: object) =>
      request(server())
        .post(url)
        .set(CSRF)
        .set('Cookie', adminCookie)
        .send(body),
    put: (url: string, body: object) =>
      request(server())
        .put(url)
        .set(CSRF)
        .set('Cookie', adminCookie)
        .send(body),
    delete: (url: string) =>
      request(server()).delete(url).set(CSRF).set('Cookie', adminCookie),
  };
  const asManager = {
    get: (url: string) =>
      request(server()).get(url).set('Cookie', managerCookie),
    post: (url: string, body: object) =>
      request(server())
        .post(url)
        .set(CSRF)
        .set('Cookie', managerCookie)
        .send(body),
    put: (url: string, body: object) =>
      request(server())
        .put(url)
        .set(CSRF)
        .set('Cookie', managerCookie)
        .send(body),
    delete: (url: string) =>
      request(server()).delete(url).set(CSRF).set('Cookie', managerCookie),
  };

  async function rows<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return dataSource.query<T[]>(sql, params);
  }

  async function countProducts(): Promise<number> {
    const [row] = await rows<{ n: number }>(
      'SELECT count(*)::int AS n FROM products',
    );
    return row.n;
  }

  async function firstProducts(limit = 2) {
    return rows<{ id: number; upc_code: string }>(
      'SELECT id, upc_code FROM products ORDER BY id LIMIT $1',
      [limit],
    );
  }

  beforeAll(async () => {
    database = await createTestDatabase();
    dataSource = database.dataSource;
    importer = new ImportService(
      dataSource,
      new SeedUsersService(new ConfigService(SEED_ENV)),
    );
    await importer.importFile(CSV_PATH); // also creates the two users
    app = await createTestApp(dataSource, { LOGIN_RATE_LIMIT: '1000' });
    adminCookie = cookieOf(await login(app, ADMIN));
    managerCookie = cookieOf(await login(app, MANAGER));
  }, 90_000);

  afterAll(async () => {
    await app.close();
    await database.drop();
  }, 60_000);

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE products, subcategories, categories, import_rows, import_runs RESTART IDENTITY CASCADE',
    );
    await importer.importFile(CSV_PATH);
    await dataSource.query("UPDATE users SET role = 'admin' WHERE email = $1", [
      ADMIN.email,
    ]);
  });

  describe('list', () => {
    it('returns the first page of 20 with the total', async () => {
      const response = await asManager.get('/products');
      const body = response.body as PageBody;

      expect(response.status).toBe(200);
      expect(body).toMatchObject({ total: 107, page: 1, pageSize: 20 });
      expect(body.items).toHaveLength(20);
    });

    it('returns the page and size asked for', async () => {
      const body = (await asManager.get('/products?page=2&pageSize=50'))
        .body as PageBody;
      const expected = await rows<{ id: number }>(
        'SELECT id FROM products ORDER BY updated_date DESC, id DESC OFFSET 50 LIMIT 50',
      );
      expect(body.items.map((item) => item.id)).toEqual(
        expected.map((row) => row.id),
      );
      expect(body).toMatchObject({ page: 2, pageSize: 50 });
    });

    it.each([
      ['pageSize=101', 'pageSize'],
      ['pageSize=0', 'pageSize'],
      ['pageSize=muchos', 'pageSize'],
      ['page=0', 'page'],
      ['page=-3', 'page'],
      ['page=uno', 'page'],
    ])('answers 400 naming the parameter for ?%s', async (query, name) => {
      const response = await asManager.get(`/products?${query}`);
      expect(response.status).toBe(400);
      expect(JSON.stringify((response.body as ErrorBody).message)).toContain(
        name,
      );
    });

    it('answers an empty page, with the real total, past the last page', async () => {
      const body = (await asManager.get('/products?page=999')).body as PageBody;
      expect(body.items).toEqual([]);
      expect(body.total).toBe(107);
    });

    it('formats every date as ISO 8601 UTC without milliseconds', async () => {
      const body = (await asManager.get('/products?pageSize=100'))
        .body as PageBody;
      for (const item of body.items) {
        expect(item.dateAdded).toMatch(ISO_SECONDS);
        expect(item.updatedDate).toMatch(ISO_SECONDS);
      }
    });

    it('orders by last modification, breaks ties by id and repeats no product', async () => {
      const first = (await asManager.get('/products?pageSize=100'))
        .body as PageBody;
      const second = (await asManager.get('/products?pageSize=100&page=2'))
        .body as PageBody;
      const ids = [...first.items, ...second.items].map((item) => item.id);

      const expected = await rows<{ id: number }>(
        'SELECT id FROM products ORDER BY updated_date DESC, id DESC',
      );
      expect(ids).toEqual(expected.map((row) => row.id));
      expect(new Set(ids).size).toBe(107);
    });

    it('exposes exactly the contract fields', async () => {
      const [item] = (
        (await asManager.get('/products?pageSize=1')).body as PageBody
      ).items;
      expect(Object.keys(item).sort()).toEqual(CONTRACT_FIELDS);
    });
  });

  describe('search and filters', () => {
    it('searches the description without regard to case', async () => {
      const body = (await asManager.get('/products?q=LECHE&pageSize=100'))
        .body as PageBody;
      const [{ n }] = await rows<{ n: number }>(
        "SELECT count(*)::int AS n FROM products WHERE upc_description ILIKE '%leche%' OR upc_code ILIKE '%leche%'",
      );
      expect(body.total).toBe(n);
      expect(n).toBeGreaterThan(0);
      for (const item of body.items) {
        expect(item.upcDescription.toLowerCase()).toContain('leche');
      }
    });

    it('treats % and _ as literal characters', async () => {
      await asAdmin.post('/products', {
        ...VALID,
        upcDescription: 'Oferta 100% natural',
      });
      const percent = (await asManager.get('/products?q=100%25'))
        .body as PageBody;
      const lone = (await asManager.get('/products?q=%25')).body as PageBody;
      const underscore = (await asManager.get('/products?q=_'))
        .body as PageBody;

      expect(percent.total).toBe(1);
      expect(lone.total).toBe(1);
      expect(underscore.total).toBe(0);
    });

    it('filters by category and subcategory', async () => {
      const body = (
        await asManager.get(
          '/products?categoryCode=lac&subCategoryCode=LAC-LEC&pageSize=100',
        )
      ).body as PageBody;
      const [{ n }] = await rows<{ n: number }>(
        "SELECT count(*)::int AS n FROM products WHERE subcategory_code = 'LAC-LEC'",
      );
      expect(body.total).toBe(n);
      for (const item of body.items) {
        expect(item).toMatchObject({
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
        });
      }
    });

    it('finds a product by its exact UPC, or none', async () => {
      const [{ upc_code }] = await firstProducts(1);
      const found = (await asManager.get(`/products?upcCode=${upc_code}`))
        .body as PageBody;
      const none = (await asManager.get('/products?upcCode=000000000000'))
        .body as PageBody;
      expect(found.total).toBe(1);
      expect(found.items[0].upcCode).toBe(upc_code);
      expect(none.total).toBe(0);
    });

    it('combines the search with a category', async () => {
      const body = (
        await asManager.get('/products?q=leche&categoryCode=BEB&pageSize=100')
      ).body as PageBody;
      for (const item of body.items) {
        expect(item.categoryCode).toBe('BEB');
        expect(item.upcDescription.toLowerCase()).toContain('leche');
      }
    });
  });

  describe('detail', () => {
    it('returns all the information of an existing product', async () => {
      const [{ id }] = await firstProducts(1);
      const response = await asManager.get(`/products/${id}`);
      expect(response.status).toBe(200);
      expect(Object.keys(response.body as object).sort()).toEqual(
        CONTRACT_FIELDS,
      );
    });

    it('answers 404 with a clear message', async () => {
      const response = await asManager.get('/products/999999');
      expect(response.status).toBe(404);
      expect((response.body as ErrorBody).message).toBe(
        'El producto 999999 no existe',
      );
    });

    it('answers 404 for an id beyond the integer range', async () => {
      expect((await asManager.get('/products/99999999999')).status).toBe(404);
    });

    it.each(['abc', '0', '-1', '1.5'])(
      'answers 400 for the id %s',
      async (id) => {
        expect((await asManager.get(`/products/${id}`)).status).toBe(400);
      },
    );
  });

  describe('create', () => {
    it('accepts a UPC with spaces around it and stores it trimmed', async () => {
      const response = await asAdmin.post('/products', {
        ...VALID,
        upcCode: ' 012345678905 ',
      });
      expect(response.status).toBe(201);
      expect((response.body as ProductBody).upcCode).toBe('012345678905');
    });

    it('creates a product with the author and dates set by the server', async () => {
      const before = Date.now();
      const response = await asAdmin.post('/products', VALID);
      const body = response.body as ProductBody;

      expect(response.status).toBe(201);
      expect(body).toMatchObject({
        ...VALID,
        sourceId: null,
        addedBy: ADMIN.email,
        modifiedBy: ADMIN.email,
      });
      expect(body.dateAdded).toBe(body.updatedDate);
      expect(body.dateAdded).toMatch(ISO_SECONDS);
      const created = new Date(body.dateAdded).getTime();
      expect(created).toBeGreaterThanOrEqual(before - 1000);
      expect(created).toBeLessThanOrEqual(Date.now() + 1000);
    });

    it('shows the new product in the listing and in its detail', async () => {
      const { id } = (await asAdmin.post('/products', VALID))
        .body as ProductBody;
      const detail = await asManager.get(`/products/${id}`);
      const listed = (await asManager.get(`/products?upcCode=${VALID.upcCode}`))
        .body as PageBody;
      expect(detail.status).toBe(200);
      expect(listed.items.map((item) => item.id)).toEqual([id]);
    });

    it('keeps the leading zero of the UPC', async () => {
      const body = (await asAdmin.post('/products', VALID)).body as ProductBody;
      expect(body.upcCode).toBe('012345678905');
      const [row] = await rows<{ upc_code: string }>(
        'SELECT upc_code FROM products WHERE id = $1',
        [body.id],
      );
      expect(row.upc_code).toBe('012345678905');
    });

    it('trims and capitalizes the codes before validating them', async () => {
      const response = await asAdmin.post('/products', {
        ...VALID,
        upcDescription: '  Con espacios  ',
        categoryCode: ' lac ',
        subCategoryCode: 'lac-lec',
      });
      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        upcDescription: 'Con espacios',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
      });
    });

    it.each([
      'id',
      'sourceId',
      'dateAdded',
      'addedBy',
      'updatedDate',
      'modifiedBy',
    ])(
      'rejects the server-owned field %s and creates nothing',
      async (field) => {
        const before = await countProducts();
        const response = await asAdmin.post('/products', {
          ...VALID,
          [field]:
            field.endsWith('Date') || field === 'dateAdded'
              ? '2020-01-01T00:00:00Z'
              : 1,
        });
        expect(response.status).toBe(400);
        expect(await countProducts()).toBe(before);
      },
    );
  });

  describe('validation', () => {
    it.each([
      ['upcCode', 'upcCode es obligatorio'],
      ['categoryCode', 'categoryCode es obligatorio'],
      ['subCategoryCode', 'subCategoryCode es obligatorio'],
      ['upcDescription', 'upcDescription es obligatoria'],
    ])('says which field is missing: %s', async (field, message) => {
      const body: Record<string, string> = { ...VALID };
      delete body[field];
      const response = await asAdmin.post('/products', body);
      expect(response.status).toBe(400);
      expect((response.body as ErrorBody).message).toEqual([message]);
    });

    it.each([
      ['scientific notation', '4.24E+11'],
      ['a letter', '32871O122691'],
      ['11 digits', '10433218194'],
      ['13 digits', '0123456789050'],
      ['a number', 12345678905],
    ])('refuses a UPC with %s and does not correct it', async (_n, upcCode) => {
      const before = await countProducts();
      const response = await asAdmin.post('/products', { ...VALID, upcCode });
      expect(response.status).toBe(400);
      expect(await countProducts()).toBe(before);
    });

    it.each(['', '   ', 'x'.repeat(201)])(
      'refuses the description of %i characters',
      async (upcDescription) => {
        const response = await asAdmin.post('/products', {
          ...VALID,
          upcDescription,
        });
        expect(response.status).toBe(400);
      },
    );

    it('refuses a subcategory of another category', async () => {
      const response = await asAdmin.post('/products', {
        ...VALID,
        categoryCode: 'BEB',
        subCategoryCode: 'LAC-LEC',
      });
      expect(response.status).toBe(400);
      expect((response.body as ErrorBody).message).toBe(
        'La subcategoría LAC-LEC no pertenece a la categoría BEB',
      );
    });

    it('names a category or a subcategory that does not exist', async () => {
      const category = await asAdmin.post('/products', {
        ...VALID,
        categoryCode: 'ZZZ',
      });
      const sub = await asAdmin.post('/products', {
        ...VALID,
        subCategoryCode: 'LAC-ZZZ',
      });
      expect((category.body as ErrorBody).message).toBe(
        'La categoría ZZZ no existe',
      );
      expect((sub.body as ErrorBody).message).toBe(
        'La subcategoría LAC-ZZZ no existe',
      );
    });
  });

  describe('unique UPC', () => {
    it('answers 409 when creating with an existing UPC, and changes nothing', async () => {
      const [{ upc_code }] = await firstProducts(1);
      const before = await countProducts();
      const response = await asAdmin.post('/products', {
        ...VALID,
        upcCode: upc_code,
      });
      expect(response.status).toBe(409);
      expect((response.body as ErrorBody).message).toBe(
        `El código UPC ${upc_code} ya existe`,
      );
      expect(await countProducts()).toBe(before);
    });

    it('answers 409 when editing with the UPC of another product, keeping the values', async () => {
      const [first, second] = await firstProducts(2);
      const original = (await asManager.get(`/products/${first.id}`))
        .body as ProductBody;
      const response = await asAdmin.put(`/products/${first.id}`, {
        upcCode: second.upc_code,
        upcDescription: 'Intento',
        categoryCode: original.categoryCode,
        subCategoryCode: original.subCategoryCode,
      });
      expect(response.status).toBe(409);
      expect((await asManager.get(`/products/${first.id}`)).body).toEqual(
        original,
      );
    });

    it('lets two simultaneous creations end with one 201 and one 409', async () => {
      const before = await countProducts();
      const responses = await Promise.all([
        asAdmin.post('/products', VALID),
        asAdmin.post('/products', VALID),
      ]);
      expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await countProducts()).toBe(before + 1);
    });

    it('does not count a product as a duplicate of itself', async () => {
      const [{ id }] = await firstProducts(1);
      const current = (await asManager.get(`/products/${id}`))
        .body as ProductBody;
      const response = await asAdmin.put(`/products/${id}`, {
        upcCode: current.upcCode,
        upcDescription: 'Misma clave',
        categoryCode: current.categoryCode,
        subCategoryCode: current.subCategoryCode,
      });
      expect(response.status).toBe(200);
    });
  });

  describe('update', () => {
    it('edits a loaded product, keeping its creation data and source id', async () => {
      const [{ id }] = await firstProducts(1);
      const before = (await asManager.get(`/products/${id}`))
        .body as ProductBody;
      const response = await asAdmin.put(`/products/${id}`, {
        upcCode: before.upcCode,
        upcDescription: 'Descripción editada',
        categoryCode: before.categoryCode,
        subCategoryCode: before.subCategoryCode,
      });
      const after = response.body as ProductBody;

      expect(response.status).toBe(200);
      expect(after.upcDescription).toBe('Descripción editada');
      expect(after.modifiedBy).toBe(ADMIN.email);
      expect(after.updatedDate).toMatch(ISO_SECONDS);
      expect(new Date(after.updatedDate).getTime()).toBeGreaterThanOrEqual(
        new Date(after.dateAdded).getTime(),
      );
      expect({
        id: after.id,
        sourceId: after.sourceId,
        dateAdded: after.dateAdded,
        addedBy: after.addedBy,
      }).toEqual({
        id: before.id,
        sourceId: before.sourceId,
        dateAdded: before.dateAdded,
        addedBy: before.addedBy,
      });
    });

    it('answers 404 for a product that does not exist', async () => {
      expect((await asAdmin.put('/products/999999', VALID)).status).toBe(404);
    });

    it('answers 400 for an invalid edit and keeps the product', async () => {
      const [{ id }] = await firstProducts(1);
      const before = (await asManager.get(`/products/${id}`))
        .body as ProductBody;
      const response = await asAdmin.put(`/products/${id}`, {
        ...VALID,
        upcCode: '123',
      });
      expect(response.status).toBe(400);
      expect((await asManager.get(`/products/${id}`)).body).toEqual(before);
    });

    it('does not offer PATCH', async () => {
      const [{ id }] = await firstProducts(1);
      const response = await request(server())
        .patch(`/products/${id}`)
        .set(CSRF)
        .set('Cookie', adminCookie)
        .send({});
      expect(response.status).toBe(404);
    });
  });

  describe('delete', () => {
    it('removes the product from the listing and from its detail', async () => {
      const [{ id }] = await firstProducts(1);
      const response = await asAdmin.delete(`/products/${id}`);
      expect(response.status).toBe(204);
      expect((await asManager.get(`/products/${id}`)).status).toBe(404);
      expect(await countProducts()).toBe(106);
    });

    it('answers 404 when the product does not exist', async () => {
      expect((await asAdmin.delete('/products/999999')).status).toBe(404);
    });

    it('answers 404, not 500, for an id beyond the integer range', async () => {
      expect((await asAdmin.delete('/products/99999999999')).status).toBe(404);
      expect((await asAdmin.put('/products/99999999999', VALID)).status).toBe(
        404,
      );
    });

    it('never deletes with a GET', async () => {
      const [{ id }] = await firstProducts(1);
      const response = await asAdmin.get(`/products/${id}/delete`);
      expect(response.status).toBe(404);
      expect((await asManager.get(`/products/${id}`)).status).toBe(200);
    });
  });

  describe('roles and session', () => {
    it('lets a manager read products and categories', async () => {
      const [{ id }] = await firstProducts(1);
      for (const url of ['/products', `/products/${id}`, '/categories']) {
        expect((await asManager.get(url)).status).toBe(200);
      }
    });

    it('refuses a manager every write with 403 and leaves the catalog as it was', async () => {
      const [{ id }] = await firstProducts(1);
      const before = await countProducts();
      const responses = [
        await asManager.post('/products', VALID),
        await asManager.put(`/products/${id}`, VALID),
        await asManager.delete(`/products/${id}`),
      ];
      expect(responses.map((r) => r.status)).toEqual([403, 403, 403]);
      expect(await countProducts()).toBe(before);
    });

    it('answers 403, not 400, to a manager who sends an invalid body', async () => {
      expect((await asManager.post('/products', {})).status).toBe(403);
    });

    it('answers 401 to every endpoint without a session', async () => {
      const calls = [
        request(server()).get('/products'),
        request(server()).get('/products/1'),
        request(server()).post('/products').set(CSRF).send(VALID),
        request(server()).put('/products/1').set(CSRF).send(VALID),
        request(server()).delete('/products/1').set(CSRF),
        request(server()).get('/categories'),
        request(server()).get('/categories/LAC/subcategories'),
      ];
      const statuses = (await Promise.all(calls)).map((r) => r.status);
      expect(statuses).toEqual([401, 401, 401, 401, 401, 401, 401]);
    });

    it('applies a role change to a token that is still valid', async () => {
      await dataSource.query(
        "UPDATE users SET role = 'manager' WHERE email = $1",
        [ADMIN.email],
      );
      const response = await asAdmin.post('/products', VALID);
      expect(response.status).toBe(403);
    });
  });

  describe('categories', () => {
    it('lists the categories ordered by code', async () => {
      const response = await asManager.get('/categories');
      expect(response.body).toEqual([
        { code: 'BEB' },
        { code: 'LAC' },
        { code: 'LIM' },
        { code: 'PAN' },
        { code: 'SNK' },
      ]);
    });

    it('lists only the subcategories of the category', async () => {
      const body = (await asManager.get('/categories/LAC/subcategories'))
        .body as { code: string; categoryCode: string }[];
      expect(body.length).toBeGreaterThan(0);
      for (const sub of body) expect(sub.categoryCode).toBe('LAC');
      expect(body.map((s) => s.code)).toEqual(
        [...body.map((s) => s.code)].sort(),
      );
    });

    it('accepts the code in lower case', async () => {
      expect(
        (await asManager.get('/categories/lac/subcategories')).status,
      ).toBe(200);
    });

    it('answers 404 for a category that does not exist', async () => {
      expect(
        (await asManager.get('/categories/ZZZ/subcategories')).status,
      ).toBe(404);
    });

    it('offers no way to write categories', async () => {
      const post = await asAdmin.post('/categories', { code: 'NEW' });
      const del = await asAdmin.delete('/categories/LAC');
      expect([post.status, del.status]).toEqual([404, 404]);
    });
  });

  describe('error format', () => {
    it('gives a validation error its request id, also in the header', async () => {
      const response = await asAdmin.post('/products', {});
      const body = response.body as ErrorBody;
      expect(body.statusCode).toBe(400);
      expect(body.requestId).toBe(response.headers['x-request-id']);
      expect(body.requestId).toBeTruthy();
    });

    it('reuses a valid request id from the client and replaces an invalid one', async () => {
      const kept = await request(server())
        .get('/test/public')
        .set('X-Request-Id', 'mi-id-123');
      const replaced = await request(server())
        .get('/test/public')
        .set('X-Request-Id', 'x'.repeat(65));
      expect(kept.headers['x-request-id']).toBe('mi-id-123');
      expect(replaced.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('shows an unexpected error with its detail, but no stack, outside production', async () => {
      const logged = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      const response = await request(server()).get('/test/boom');
      const body = response.body as ErrorBody;

      expect(response.status).toBe(500);
      expect(body.message).toBe('fallo técnico interno');
      expect(body.detail).toBe('Key (upc_code)=(1) already exists.');
      expect(JSON.stringify(body)).not.toMatch(/\bat \w|\.ts:\d+/);
      expect(logged).toHaveBeenCalledWith(
        expect.stringContaining(body.requestId),
        expect.stringContaining('fallo técnico interno'),
      );
      logged.mockRestore();
    });

    it('answers 413, not 500, to a body over the size limit', async () => {
      const response = await request(server())
        .post('/products')
        .set(CSRF)
        .set('Cookie', adminCookie)
        .send({ ...VALID, upcDescription: 'x'.repeat(200_000) });
      expect(response.status).toBe(413);
      expect((response.body as ErrorBody).requestId).toBeTruthy();
    });

    it.each([undefined, 'prod'])(
      'hides the technical detail when NODE_ENV is %s',
      async (nodeEnv) => {
        // jest sets NODE_ENV=test; an unset or misspelled value must not leak.
        const previous = process.env.NODE_ENV;
        if (nodeEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = nodeEnv;
        const lenient = await createTestApp(dataSource, {
          LOGIN_RATE_LIMIT: '1000',
        });
        if (previous === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previous;
        const logged = jest
          .spyOn(Logger.prototype, 'error')
          .mockImplementation(() => undefined);
        try {
          const response = await request(lenient.getHttpServer()).get(
            '/test/boom',
          );
          expect(response.status).toBe(500);
          expect(JSON.stringify(response.body)).not.toContain('fallo técnico');
          expect(JSON.stringify(response.body)).not.toContain('upc_code');
        } finally {
          logged.mockRestore();
          await lenient.close();
        }
      },
    );

    it('hides the technical detail in production but keeps the request id and the log', async () => {
      const production = await createTestApp(dataSource, {
        NODE_ENV: 'production',
        LOGIN_RATE_LIMIT: '1000',
      });
      const logged = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      try {
        const response = await request(production.getHttpServer()).get(
          '/test/boom',
        );
        const body = response.body as ErrorBody;

        expect(response.status).toBe(500);
        expect(JSON.stringify(body)).not.toContain('fallo técnico');
        expect(JSON.stringify(body)).not.toContain('upc_code');
        expect(body.requestId).toBe(response.headers['x-request-id']);
        expect(logged).toHaveBeenCalledWith(
          expect.stringContaining(body.requestId),
          expect.anything(),
        );
      } finally {
        logged.mockRestore();
        await production.close();
      }
    });
  });
});
