import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { TokenService } from '../src/auth/token.service';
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

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Identity = 'anonymous' | 'invalid token' | 'manager' | 'admin';
type TokenForm = 'cookie' | 'bearer';

interface Credentials {
  cookie: string;
  accessToken: string;
}

interface RouteCase {
  name: string;
  method: Method;
  /** `:id` is replaced by an existing product. */
  path: string;
  /** Builds a body that is valid, so a 403 can never be mistaken for a 400. */
  body?: (product: ProductBody) => object;
  /** Status for each identity; `invalid token` and `anonymous` default to 401. */
  expected: { manager: number; admin: number; anonymous?: number };
  /** Writes by an allowed role change the catalog; reads and rejections never do. */
  writes: boolean;
}

interface ProductBody {
  id: number;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
}

const FREE_UPC = '012345678905';

/** Every route of products and categories, plus the two write routes we never offer. */
const ROUTES: RouteCase[] = [
  {
    name: 'GET /products',
    method: 'get',
    path: '/products',
    expected: { manager: 200, admin: 200 },
    writes: false,
  },
  {
    name: 'GET /products/:id',
    method: 'get',
    path: '/products/:id',
    expected: { manager: 200, admin: 200 },
    writes: false,
  },
  {
    name: 'GET /categories',
    method: 'get',
    path: '/categories',
    expected: { manager: 200, admin: 200 },
    writes: false,
  },
  {
    name: 'GET /categories/:code/subcategories',
    method: 'get',
    path: '/categories/LAC/subcategories',
    expected: { manager: 200, admin: 200 },
    writes: false,
  },
  {
    name: 'POST /products',
    method: 'post',
    path: '/products',
    body: (p) => ({
      upcCode: FREE_UPC,
      upcDescription: 'Producto de la matriz',
      categoryCode: p.categoryCode,
      subCategoryCode: p.subCategoryCode,
    }),
    expected: { manager: 403, admin: 201 },
    writes: true,
  },
  {
    name: 'PUT /products/:id',
    method: 'put',
    path: '/products/:id',
    body: (p) => ({
      upcCode: p.upcCode,
      upcDescription: 'Descripción de la matriz',
      categoryCode: p.categoryCode,
      subCategoryCode: p.subCategoryCode,
    }),
    expected: { manager: 403, admin: 200 },
    writes: true,
  },
  {
    name: 'DELETE /products/:id',
    method: 'delete',
    path: '/products/:id',
    expected: { manager: 403, admin: 204 },
    writes: true,
  },
  // Not offered to anyone: no route exists, so no role has another way to write.
  {
    name: 'PATCH /products/:id',
    method: 'patch',
    path: '/products/:id',
    body: () => ({}),
    expected: { manager: 404, admin: 404, anonymous: 404 },
    writes: false,
  },
  {
    name: 'GET /products/:id/delete',
    method: 'get',
    path: '/products/:id/delete',
    expected: { manager: 404, admin: 404, anonymous: 404 },
    writes: false,
  },
];

describe('Permissions by role (integration)', () => {
  let database: TestDatabase;
  let dataSource: DataSource;
  let app: TestApp;
  let importer: ImportService;
  let tokens: TokenService;
  let product: ProductBody;
  let managerId: string;
  const credentials = {} as Record<'manager' | 'admin', Credentials>;

  const server = () => app.getHttpServer();

  async function fingerprint(): Promise<string> {
    const rows = await dataSource.query<unknown[]>(
      `SELECT id, upc_code, upc_description, subcategory_code, date_added,
              updated_date, added_by, modified_by
         FROM products ORDER BY id`,
    );
    return JSON.stringify(rows);
  }

  function send(route: RouteCase, identity: Identity, form: TokenForm) {
    const path = route.path.replace(':id', String(product.id));
    let call = request(server())[route.method](path).set(CSRF);
    if (identity === 'invalid token') {
      call =
        form === 'cookie'
          ? call.set('Cookie', 'access_token=no-es-un-jwt')
          : call.set('Authorization', 'Bearer no-es-un-jwt');
    } else if (identity !== 'anonymous') {
      const who = credentials[identity];
      call =
        form === 'cookie'
          ? call.set('Cookie', who.cookie)
          : call.set('Authorization', `Bearer ${who.accessToken}`);
    }
    return route.body ? call.send(route.body(product)) : call;
  }

  async function signIn(
    who: typeof ADMIN | typeof MANAGER,
  ): Promise<Credentials> {
    const response = await login(app, who);
    return {
      cookie: cookieOf(response),
      accessToken: (response.body as { accessToken: string }).accessToken,
    };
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
    tokens = app.get(TokenService);
    credentials.admin = await signIn(ADMIN);
    credentials.manager = await signIn(MANAGER);
    const [row] = await dataSource.query<{ id: string }[]>(
      'SELECT id FROM users WHERE email = $1',
      [MANAGER.email],
    );
    managerId = row.id;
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
    await dataSource.query(
      "UPDATE users SET role = 'admin', is_active = true WHERE email = $1",
      [ADMIN.email],
    );
    await dataSource.query(
      "UPDATE users SET role = 'manager', is_active = true WHERE email = $1",
      [MANAGER.email],
    );
    const first = await request(server())
      .get('/products?pageSize=1')
      .set('Cookie', credentials.admin.cookie);
    product = (first.body as { items: ProductBody[] }).items[0];
  });

  describe('every route, every identity, both ways to present the token', () => {
    const cases = ROUTES.flatMap((route) =>
      (['cookie', 'bearer'] as const).flatMap((form) =>
        (['manager', 'admin'] as const).map(
          (identity) => [route.name, identity, form, route] as const,
        ),
      ),
    );

    it.each(cases)(
      '%s as %s with the token in a %s',
      async (_name, identity, form, route) => {
        const before = await fingerprint();
        const response = await send(route, identity, form);

        expect(response.status).toBe(route.expected[identity]);
        const rejected = route.expected[identity] >= 400;
        if (rejected || !route.writes) {
          expect(await fingerprint()).toBe(before);
        } else {
          expect(await fingerprint()).not.toBe(before);
        }
      },
    );

    it.each(
      ROUTES.flatMap((route) =>
        (['cookie', 'bearer'] as const).flatMap((form) =>
          (['anonymous', 'invalid token'] as const).map(
            (identity) => [route.name, identity, form, route] as const,
          ),
        ),
      ),
    )(
      '%s as %s with the token in a %s',
      async (_name, identity, form, route) => {
        const before = await fingerprint();
        const response = await send(route, identity, form);

        // A route that does not exist is a 404 for everyone, before any guard.
        expect(response.status).toBe(route.expected.anonymous ?? 401);
        expect(await fingerprint()).toBe(before);
      },
    );
  });

  describe('two credentials in one request', () => {
    const write = (call: request.Test) =>
      call.set(CSRF).send({
        upcCode: FREE_UPC,
        upcDescription: 'Credenciales mezcladas',
        categoryCode: product.categoryCode,
        subCategoryCode: product.subCategoryCode,
      });

    it('lets the Authorization header win over the cookie (manager cookie, admin header)', async () => {
      const response = await write(
        request(server())
          .post('/products')
          .set('Cookie', credentials.manager.cookie)
          .set('Authorization', `Bearer ${credentials.admin.accessToken}`),
      );
      expect(response.status).toBe(201);
    });

    it('does not let a stronger cookie rescue a weaker header (admin cookie, manager header)', async () => {
      const before = await fingerprint();
      const response = await write(
        request(server())
          .post('/products')
          .set('Cookie', credentials.admin.cookie)
          .set('Authorization', `Bearer ${credentials.manager.accessToken}`),
      );
      expect(response.status).toBe(403);
      expect(await fingerprint()).toBe(before);
    });
  });

  describe('the CSRF check comes first', () => {
    it.each(['anonymous', 'manager', 'admin'] as const)(
      'refuses a write without X-Requested-With as %s',
      async (identity) => {
        const before = await fingerprint();
        let call = request(server()).post('/products');
        if (identity !== 'anonymous') {
          call = call.set('Cookie', credentials[identity].cookie);
        }
        const response = await call.send({
          upcCode: FREE_UPC,
          upcDescription: 'Sin cabecera',
          categoryCode: product.categoryCode,
          subCategoryCode: product.subCategoryCode,
        });
        expect(response.status).toBe(403);
        expect(JSON.stringify(response.body)).toContain('X-Requested-With');
        expect(await fingerprint()).toBe(before);
      },
    );
  });

  describe('a manager and an administrator read the same data', () => {
    it.each([
      '/products?pageSize=100',
      '/products?pageSize=100&page=2',
      '/products/:id',
      '/categories',
      '/categories/LAC/subcategories',
    ])('%s', async (path) => {
      const url = path.replace(':id', String(product.id));
      const asManager = await request(server())
        .get(url)
        .set('Cookie', credentials.manager.cookie);
      const asAdmin = await request(server())
        .get(url)
        .set('Cookie', credentials.admin.cookie);
      expect(asManager.status).toBe(200);
      expect(asManager.body).toEqual(asAdmin.body);
    });
  });

  describe('the role comes from the database, not from the token', () => {
    it('refuses a validly signed token that claims admin for a manager', async () => {
      const forged = await tokens.issue({ id: managerId, role: 'admin' });
      const before = await fingerprint();

      for (const set of [
        (r: request.Test) =>
          r.set('Authorization', `Bearer ${forged.accessToken}`),
        (r: request.Test) =>
          r.set('Cookie', `access_token=${forged.accessToken}`),
      ]) {
        const response = await set(
          request(server()).post('/products').set(CSRF),
        ).send({
          upcCode: FREE_UPC,
          upcDescription: 'No debería crearse',
          categoryCode: product.categoryCode,
          subCategoryCode: product.subCategoryCode,
        });
        expect(response.status).toBe(403);
      }
      expect(await fingerprint()).toBe(before);
    });

    it('reports the stored role, not the claimed one', async () => {
      const forged = await tokens.issue({ id: managerId, role: 'admin' });
      const me = await request(server())
        .get('/auth/me')
        .set('Authorization', `Bearer ${forged.accessToken}`);
      expect(me.body).toMatchObject({ email: MANAGER.email, role: 'manager' });
    });

    it('lets a promoted manager write with the token issued before the promotion', async () => {
      await dataSource.query(
        "UPDATE users SET role = 'admin' WHERE email = $1",
        [MANAGER.email],
      );
      const response = await request(server())
        .post('/products')
        .set(CSRF)
        .set('Authorization', `Bearer ${credentials.manager.accessToken}`)
        .send({
          upcCode: FREE_UPC,
          upcDescription: 'Creado tras el ascenso',
          categoryCode: product.categoryCode,
          subCategoryCode: product.subCategoryCode,
        });
      expect(response.status).toBe(201);
    });

    it('refuses a demoted administrator who still holds the token issued as admin', async () => {
      await dataSource.query(
        "UPDATE users SET role = 'manager' WHERE email = $1",
        [ADMIN.email],
      );
      const before = await fingerprint();
      const response = await request(server())
        .post('/products')
        .set(CSRF)
        .set('Authorization', `Bearer ${credentials.admin.accessToken}`)
        .send({
          upcCode: FREE_UPC,
          upcDescription: 'No debería crearse',
          categoryCode: product.categoryCode,
          subCategoryCode: product.subCategoryCode,
        });
      expect(response.status).toBe(403);
      expect(await fingerprint()).toBe(before);
    });

    it('refuses a deactivated manager who still holds a valid token', async () => {
      await dataSource.query(
        'UPDATE users SET is_active = false WHERE email = $1',
        [MANAGER.email],
      );
      const read = await request(server())
        .get('/products')
        .set('Cookie', credentials.manager.cookie);
      const write = await request(server())
        .post('/products')
        .set(CSRF)
        .set('Cookie', credentials.manager.cookie)
        .send({});
      expect([read.status, write.status]).toEqual([401, 401]);
    });
  });
});
