import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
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

const PATHS = ['/docs', '/docs-json'];
const SEED_ENV = {
  SEED_ADMIN_EMAIL: ADMIN.email,
  SEED_ADMIN_PASSWORD: ADMIN.password,
  SEED_MANAGER_EMAIL: MANAGER.email,
  SEED_MANAGER_PASSWORD: MANAGER.password,
};

interface Schema {
  $ref?: string;
  properties?: Record<string, unknown>;
}
interface OpenApi {
  components: { schemas: Record<string, Schema> };
}

describe('API documentation (integration)', () => {
  let database: TestDatabase;

  beforeAll(async () => {
    database = await createTestDatabase();
  }, 60_000);

  afterAll(async () => {
    await database.drop();
  }, 60_000);

  describe('publication depends on NODE_ENV', () => {
    async function startWith(nodeEnv: string | undefined): Promise<TestApp> {
      const previous = process.env.NODE_ENV;
      if (nodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = nodeEnv;
      try {
        return await createTestApp(database.dataSource);
      } finally {
        if (previous === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previous;
      }
    }

    it.each(['development', 'test'])(
      'is published when NODE_ENV is %s',
      async (nodeEnv) => {
        const app = await startWith(nodeEnv);
        try {
          for (const path of PATHS) {
            expect(
              (await request(app.getHttpServer()).get(path).redirects(1))
                .status,
            ).toBe(200);
          }
        } finally {
          await app.close();
        }
      },
    );

    it.each([['production'], ['prod'], [''], [undefined]])(
      'is not published when NODE_ENV is %p',
      async (nodeEnv) => {
        const app = await startWith(nodeEnv);
        try {
          for (const path of [...PATHS, '/docs/swagger-ui-init.js']) {
            expect((await request(app.getHttpServer()).get(path)).status).toBe(
              404,
            );
          }
        } finally {
          await app.close();
        }
      },
    );
  });

  describe('the published interface', () => {
    let app: TestApp;

    beforeAll(async () => {
      app = await createTestApp(database.dataSource);
    }, 60_000);

    afterAll(() => app.close());

    it('needs no session', async () => {
      const page = await request(app.getHttpServer()).get('/docs').redirects(1);
      expect(page.status).toBe(200);
      expect(page.headers['content-type']).toContain('text/html');
      expect(page.text).toContain('swagger-ui');
    });

    it('loads its own files', async () => {
      for (const file of [
        'swagger-ui-init.js',
        'swagger-ui-bundle.js',
        'swagger-ui.css',
      ]) {
        const response = await request(app.getHttpServer()).get(
          `/docs/${file}`,
        );
        expect(response.status).toBe(200);
      }
    });

    it('keeps the security headers, without forcing https on the docs pages', async () => {
      const docs = await request(app.getHttpServer()).get('/docs').redirects(1);
      const csp = String(docs.headers['content-security-policy']);
      expect(csp).toContain("script-src 'self'");
      expect(csp).not.toContain('upgrade-insecure-requests');
      expect(docs.headers['x-content-type-options']).toBe('nosniff');

      const api = await request(app.getHttpServer()).get('/health');
      expect(String(api.headers['content-security-policy'])).toContain(
        'upgrade-insecure-requests',
      );
    });

    it('adds the CSRF header to requests that change data', async () => {
      const init = await request(app.getHttpServer()).get(
        '/docs/swagger-ui-init.js',
      );
      expect(init.text).toContain('requestInterceptor');
      expect(init.text).toContain('X-Requested-With');
    });

    describe('"Try it out" from the interface (a browser sends Origin)', () => {
      const own = { Host: 'api.local:3000', Origin: 'http://api.local:3000' };
      const body = { username: ADMIN.email, password: ADMIN.password };

      beforeAll(async () => {
        await new ImportService(
          database.dataSource,
          new SeedUsersService(new ConfigService(SEED_ENV)),
        ).importFile(join(REPO_ROOT, 'data', 'productos.csv'));
      }, 60_000);

      it("logs in from the API's own origin", async () => {
        const response = await request(app.getHttpServer())
          .post('/auth/login')
          .set(own)
          .set('X-Requested-With', 'swagger-ui')
          .send(body);
        expect(response.status).toBe(200);
      });

      it('still refuses a foreign origin and a missing header', async () => {
        const foreign = await request(app.getHttpServer())
          .post('/auth/login')
          .set({ ...own, Origin: 'https://evil.example' })
          .set('X-Requested-With', 'swagger-ui')
          .send(body);
        expect(foreign.status).toBe(403);

        const noHeader = await request(app.getHttpServer())
          .post('/auth/login')
          .set(own)
          .send(body);
        expect(noHeader.status).toBe(403);
      });

      it('does not accept the own origin when the documentation is not published', async () => {
        const previous = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        let production: TestApp;
        try {
          production = await createTestApp(database.dataSource);
        } finally {
          process.env.NODE_ENV = previous;
        }
        try {
          const response = await request(production.getHttpServer())
            .post('/auth/login')
            .set(own)
            .set('X-Requested-With', 'swagger-ui')
            .send(body);
          expect(response.status).toBe(403);
          expect((response.body as { message: string }).message).toBe(
            'Origen no permitido',
          );
        } finally {
          await production.close();
        }
      });
    });

    it('serves a document with title, description and the four tags', async () => {
      const { body } = (await request(app.getHttpServer()).get(
        '/docs-json',
      )) as {
        body: {
          openapi: string;
          info: { title: string; description: string };
          tags: { name: string }[];
        };
      };
      expect(body.openapi).toMatch(/^3\./);
      expect(body.info.title).toBe('Catálogo de Productos UPC');
      expect(body.info.description).toContain('rol `admin`');
      expect(body.tags.map((tag) => tag.name)).toEqual([
        'Autenticación',
        'Productos',
        'Categorías',
        'Salud',
      ]);
    });
  });
  describe('the response models match the real responses', () => {
    let app: TestApp;
    let document: OpenApi;
    let cookie: string;

    const server = () => app.getHttpServer();
    const keysOf = (schema: string) =>
      Object.keys(document.components.schemas[schema].properties ?? {}).sort();
    const sorted = (value: object) => Object.keys(value).sort();

    beforeAll(async () => {
      await new ImportService(
        database.dataSource,
        new SeedUsersService(new ConfigService(SEED_ENV)),
      ).importFile(join(REPO_ROOT, 'data', 'productos.csv'));
      app = await createTestApp(database.dataSource, {
        LOGIN_RATE_LIMIT: '1000',
      });
      document = (await request(server()).get('/docs-json')).body as OpenApi;
      cookie = cookieOf(await login(app, ADMIN));
    }, 90_000);

    afterAll(() => app.close());

    interface Page {
      items: object[];
    }

    it('product, page, categories, subcategories and health', async () => {
      const page = (
        await request(server()).get('/products').set('Cookie', cookie)
      ).body as Page;
      expect(sorted(page)).toEqual(keysOf('ProductPageDto'));
      expect(sorted(page.items[0])).toEqual(keysOf('ProductDto'));

      const created = await request(server())
        .post('/products')
        .set(CSRF)
        .set('Cookie', cookie)
        .send({
          upcCode: '012345678905',
          upcDescription: 'Para la documentación',
          categoryCode: 'LAC',
          subCategoryCode: 'LAC-LEC',
        });
      expect(created.status).toBe(201);
      expect(sorted(created.body as object)).toEqual(keysOf('ProductDto'));

      const categories = (
        await request(server()).get('/categories').set('Cookie', cookie)
      ).body as object[];
      expect(sorted(categories[0])).toEqual(keysOf('CategoryDto'));

      const subs = (
        await request(server())
          .get('/categories/LAC/subcategories')
          .set('Cookie', cookie)
      ).body as object[];
      expect(sorted(subs[0])).toEqual(keysOf('SubCategoryDto'));

      const health = (await request(server()).get('/health')).body as object;
      expect(sorted(health)).toEqual(keysOf('HealthDto'));
    });

    it('login, session and error bodies', async () => {
      const session = await login(app, ADMIN);
      expect(sorted(session.body as object)).toEqual(
        keysOf('LoginResponseDto'),
      );
      expect(sorted((session.body as { user: object }).user)).toEqual(
        keysOf('SessionUserDto'),
      );

      const me = await request(server()).get('/auth/me').set('Cookie', cookie);
      expect(sorted(me.body as object)).toEqual(keysOf('SessionUserDto'));

      const missing = await request(server())
        .get('/products/999999')
        .set('Cookie', cookie);
      expect(missing.status).toBe(404);
      expect(sorted(missing.body as object)).toEqual(
        keysOf('ErrorResponseDto'),
      );
    });
  });
});
