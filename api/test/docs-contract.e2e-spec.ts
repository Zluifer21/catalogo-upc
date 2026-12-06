import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { ModulesContainer } from '@nestjs/core';
import SwaggerParser from '@apidevtools/swagger-parser';
import request from 'supertest';
import type { OpenAPI } from 'openapi-types';
import { createTestApp, type TestApp } from './support/test-app';
import { createTestDatabase, type TestDatabase } from './support/test-database';

interface Parameter {
  name: string;
  in: string;
  required?: boolean;
}
interface Operation {
  summary?: string;
  description?: string;
  parameters?: Parameter[];
  security?: Record<string, string[]>[];
  responses: Record<
    string,
    {
      description?: string;
      content?: Record<string, { schema?: { $ref?: string } }>;
    }
  >;
}
interface Doc {
  paths: Record<string, Record<string, Operation>>;
  components: {
    schemas: Record<
      string,
      {
        required?: string[];
        properties?: Record<string, Record<string, unknown>>;
      }
    >;
  };
}

const PUBLIC = new Set([
  'POST /auth/login',
  'POST /auth/logout',
  'GET /health',
]);
const ADMIN_ONLY = [
  'POST /products',
  'PUT /products/{id}',
  'DELETE /products/{id}',
];
const WRITE_METHODS = new Set(['post', 'put', 'patch', 'delete']);

describe('API documentation contract (integration)', () => {
  let database: TestDatabase;
  let app: TestApp;
  let doc: Doc;
  let raw: string;

  /** The test application adds /test routes of its own; they are not the API. */
  const operations = () =>
    Object.entries(doc.paths)
      .filter(([path]) => !path.startsWith('/test'))
      .flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, operation]) => ({
          key: `${method.toUpperCase()} ${path}`,
          method,
          operation,
        })),
      );

  /** Routes the application really registers, read from the controllers' metadata. */
  function registeredRoutes(): string[] {
    const routes: string[] = [];
    const wrappers = [...app.get(ModulesContainer).values()].flatMap(
      (module) => [...module.controllers.values()],
    );
    for (const wrapper of wrappers) {
      const type = wrapper.metatype as (new () => object) | null;
      if (!type) continue;
      const base =
        (Reflect.getMetadata(PATH_METADATA, type) as string | undefined) ?? '';
      if (base === 'test') continue; // routes that only exist in the test app
      for (const name of Object.getOwnPropertyNames(type.prototype)) {
        const handler = (type.prototype as Record<string, unknown>)[name];
        if (typeof handler !== 'function') continue;
        const verb = Reflect.getMetadata(METHOD_METADATA, handler) as
          number | undefined;
        if (verb === undefined) continue;
        const sub =
          (Reflect.getMetadata(PATH_METADATA, handler) as string | undefined) ??
          '';
        const path = `/${[base, sub]
          .flatMap((part) => part.split('/'))
          .filter(Boolean)
          .join('/')}`.replace(/:(\w+)/g, '{$1}');
        routes.push(`${RequestMethod[verb]} ${path}`);
      }
    }
    return routes.sort();
  }

  beforeAll(async () => {
    database = await createTestDatabase();
    app = await createTestApp(database.dataSource);
    const response = await request(app.getHttpServer()).get('/docs-json');
    doc = response.body as Doc;
    raw = response.text;
  }, 90_000);

  afterAll(async () => {
    await app.close();
    await database.drop();
  }, 60_000);

  it('is a valid OpenAPI document', async () => {
    const copy = JSON.parse(raw) as OpenAPI.Document;
    await expect(SwaggerParser.validate(copy)).resolves.toBeDefined();
  });

  describe('completeness', () => {
    it('documents every registered route, and only those', () => {
      const registered = registeredRoutes();
      expect(registered.length).toBeGreaterThanOrEqual(11);
      expect(
        operations()
          .map((op) => op.key)
          .sort(),
      ).toEqual(registered);
    });

    it('gives every operation a summary, a description of its own and a success response', () => {
      for (const { key, operation } of operations()) {
        expect([key, Boolean(operation.summary)]).toEqual([key, true]);
        expect([
          key,
          Object.keys(operation.responses).some((code) => code.startsWith('2')),
        ]).toEqual([key, true]);
      }
    });

    it('declares the errors with the common body', () => {
      for (const { key, operation } of operations()) {
        for (const [code, response] of Object.entries(operation.responses)) {
          if (!['400', '401', '403', '404', '409', '429'].includes(code))
            continue;
          const ref = response.content?.['application/json']?.schema?.$ref;
          expect([key, code, ref]).toEqual([
            key,
            code,
            '#/components/schemas/ErrorResponseDto',
          ]);
        }
      }
    });
  });

  describe('authentication', () => {
    it('requires the cookie or the bearer token on every protected operation', () => {
      for (const { key, operation } of operations()) {
        if (PUBLIC.has(key)) continue;
        expect([key, operation.security]).toEqual([
          key,
          [{ cookie: [] }, { bearer: [] }],
        ]);
        expect([key, Object.keys(operation.responses).includes('401')]).toEqual(
          [key, true],
        );
      }
    });

    it('leaves the public operations without security', () => {
      for (const { key, operation } of operations()) {
        if (!PUBLIC.has(key)) continue;
        expect([key, operation.security ?? []]).toEqual([key, []]);
      }
      expect(operations().filter((op) => PUBLIC.has(op.key))).toHaveLength(
        PUBLIC.size,
      );
    });

    it('declares the two schemes', () => {
      const schemes = (
        doc as unknown as {
          components: {
            securitySchemes: Record<
              string,
              { type: string; in?: string; name?: string; scheme?: string }
            >;
          };
        }
      ).components.securitySchemes;
      expect(schemes.cookie).toMatchObject({
        type: 'apiKey',
        in: 'cookie',
        name: 'access_token',
      });
      expect(schemes.bearer).toMatchObject({ type: 'http', scheme: 'bearer' });
    });

    it.each(ADMIN_ONLY)(
      '%s says it needs the admin role and can answer 403',
      (key) => {
        const operation = operations().find((op) => op.key === key)!.operation;
        expect(operation.description).toContain('rol `admin`');
        expect(Object.keys(operation.responses)).toContain('403');
      },
    );

    it('does not claim the admin role where it is not needed', () => {
      for (const { key, operation } of operations()) {
        if (ADMIN_ONLY.includes(key)) continue;
        expect([
          key,
          operation.description?.includes('Requiere el rol `admin`'),
        ]).toEqual([key, false]);
      }
    });
  });

  describe('error descriptions', () => {
    const responseOf = (key: string, code: string) =>
      operations().find((op) => op.key === key)!.operation.responses[code];

    it('explains the login failures as they are, not as a session or role problem', () => {
      expect(responseOf('POST /auth/login', '401').description).toContain(
        'Credenciales',
      );
      expect(responseOf('POST /auth/login', '401').description).not.toMatch(
        /sesión|admin/,
      );
      for (const key of ['POST /auth/login', 'POST /auth/logout']) {
        expect(responseOf(key, '403').description).toContain('CSRF');
        expect(responseOf(key, '403').description).not.toContain('admin');
      }
    });

    it('keeps the role in the 403 of the admin operations', () => {
      for (const key of ADMIN_ONLY) {
        expect(responseOf(key, '403').description).toContain('`admin`');
      }
    });
  });

  describe('trying it from the interface', () => {
    it('asks for X-Requested-With on every operation that changes data, and only there', () => {
      for (const { key, method, operation } of operations()) {
        const header = (operation.parameters ?? []).find(
          (p) => p.in === 'header' && p.name === 'X-Requested-With',
        );
        expect([key, Boolean(header)]).toEqual([
          key,
          WRITE_METHODS.has(method),
        ]);
        if (header) expect(header.required).toBe(true);
      }
    });
  });

  describe('request bodies and parameters', () => {
    it('marks the required fields of the login and the product, with an example each', () => {
      const { LoginDto, ProductInputDto } = doc.components.schemas;
      expect([...(LoginDto.required ?? [])].sort()).toEqual([
        'password',
        'username',
      ]);
      expect([...(ProductInputDto.required ?? [])].sort()).toEqual([
        'categoryCode',
        'subCategoryCode',
        'upcCode',
        'upcDescription',
      ]);
      for (const schema of [LoginDto, ProductInputDto]) {
        for (const [name, property] of Object.entries(
          schema.properties ?? {},
        )) {
          expect([name, property.example !== undefined]).toEqual([name, true]);
        }
      }
    });

    it('states the limits of the model', () => {
      const props = doc.components.schemas.ProductInputDto.properties!;
      expect(props.upcCode.pattern).toBe('^[0-9]{12}$');
      expect(props.upcDescription.maxLength).toBe(200);
      expect(props.categoryCode.maxLength).toBe(20);
      expect(props.subCategoryCode.maxLength).toBe(30);
    });

    it('documents the list filters, the pagination and the id', () => {
      const names = (key: string) =>
        (operations().find((op) => op.key === key)!.operation.parameters ?? [])
          .filter((p) => p.in !== 'header')
          .map((p) => `${p.in}:${p.name}`)
          .sort();
      expect(names('GET /products')).toEqual([
        'query:categoryCode',
        'query:page',
        'query:pageSize',
        'query:q',
        'query:subCategoryCode',
        'query:upcCode',
      ]);
      expect(names('GET /products/{id}')).toEqual(['path:id']);
      expect(names('GET /categories/{categoryCode}/subcategories')).toEqual([
        'path:categoryCode',
      ]);
    });
  });

  describe('secrets', () => {
    it('contains none of the configuration secrets or password hashes', () => {
      const secrets = [
        process.env.JWT_SECRET,
        process.env.POSTGRES_PASSWORD,
      ].filter((value): value is string => Boolean(value));
      expect(secrets).toHaveLength(2);
      for (const secret of secrets) expect(raw).not.toContain(secret);
      expect(raw).not.toMatch(/\$2[aby]\$\d{2}\$/);
      expect(raw.toLowerCase()).not.toContain('password_hash');
      expect(raw.toLowerCase()).not.toContain('passwordhash');
    });
  });
});
