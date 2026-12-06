import { Logger } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { createTestApp, CSRF, type TestApp } from './support/test-app';
import { createTestDatabase, type TestDatabase } from './support/test-database';

interface Body {
  status?: string;
  database?: string;
}

describe('Health (integration)', () => {
  let database: TestDatabase;
  let app: TestApp;

  const server = () => app.getHttpServer();

  beforeAll(async () => {
    database = await createTestDatabase();
    app = await createTestApp(database.dataSource);
  }, 60_000);

  afterAll(async () => {
    await app.close();
    await database.drop();
  }, 60_000);

  describe('with the database up', () => {
    it('answers 200 with the exact body, with no session', async () => {
      const response = await request(server()).get('/health');
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: 'ok', database: 'up' });
    });

    it.each([
      [
        'an invalid bearer token',
        (r: request.Test) => r.set('Authorization', 'Bearer basura'),
      ],
      [
        'an invalid cookie',
        (r: request.Test) => r.set('Cookie', 'access_token=basura'),
      ],
    ])('answers the same with %s, not 401', async (_name, set) => {
      const response = await set(request(server()).get('/health'));
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: 'ok', database: 'up' });
    });

    it('also answers HEAD, with the same status and no body', async () => {
      const response = await request(server()).head('/health');
      expect(response.status).toBe(200);
      expect(response.text ?? '').toBe('');
    });

    it('carries a request id', async () => {
      const response = await request(server()).get('/health');
      expect(response.headers['x-request-id']).toBeTruthy();
    });

    it.each(['post', 'put', 'patch', 'delete'] as const)(
      'offers nothing but GET and HEAD: %s is 404',
      async (method) => {
        const response = await request(server())[method]('/health').set(CSRF);
        expect(response.status).toBe(404);
      },
    );
  });

  describe('with the database down', () => {
    let logged: jest.SpyInstance;

    beforeEach(() => {
      logged = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
    });

    afterEach(() => logged.mockRestore());

    it('answers 503 with a body that says nothing else, and recovers', async () => {
      const own = await createTestApp(database.dataSource);
      const connection = own.get(DataSource);
      try {
        expect((await request(own.getHttpServer()).get('/health')).status).toBe(
          200,
        );

        await connection.destroy();
        const down = await request(own.getHttpServer()).get('/health');

        expect(down.status).toBe(503);
        expect(down.body).toEqual({ status: 'error', database: 'down' });
        const text = JSON.stringify(down.body).toLowerCase();
        for (const leak of [
          'postgres',
          'localhost',
          'password',
          'connection',
          'econn',
          '5432',
          'at ',
        ]) {
          expect(text).not.toContain(leak);
        }

        await connection.initialize();
        const back = await request(own.getHttpServer()).get('/health');
        expect(back.status).toBe(200);
        expect((back.body as Body).database).toBe('up');
      } finally {
        if (!connection.isInitialized) await connection.initialize();
        await own.close();
      }
    });

    it('keeps the reason in the server log with the request id, not in the response', async () => {
      const own = await createTestApp(database.dataSource);
      const connection = own.get(DataSource);
      try {
        await connection.destroy();
        const down = await request(own.getHttpServer())
          .get('/health')
          .set('X-Request-Id', 'sonda-123');

        expect(down.status).toBe(503);
        expect(down.headers['x-request-id']).toBe('sonda-123');
        expect(logged).toHaveBeenCalledTimes(1);
        const [message] = logged.mock.calls[0] as [string];
        expect(message).toContain('[sonda-123]');
        expect(message).toContain('La base de datos no responde');
        expect(JSON.stringify(down.body)).not.toContain('sonda-123');
      } finally {
        if (!connection.isInitialized) await connection.initialize();
        await own.close();
      }
    });
  });
});
