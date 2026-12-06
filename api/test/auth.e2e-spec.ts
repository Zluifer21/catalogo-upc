import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { hashSync } from 'bcryptjs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AUTH_CONFIG, type AuthConfig } from '../src/auth/auth.constants';
import { TokenService } from '../src/auth/token.service';
import { configureApp } from '../src/configure-app';
import { createTestDatabase, type TestDatabase } from './support/test-database';
import { TestRoutesModule } from './support/test-routes';

const ADMIN = { email: 'admin@prueba.local', password: 'Admin123!' };
const MANAGER = { email: 'manager@prueba.local', password: 'Manager123!' };
const INACTIVE = { email: 'baja@prueba.local', password: 'Baja123!' };
const CSRF = { 'X-Requested-With': 'e2e' };

let database: TestDatabase;
let dataSource: DataSource;

async function createApp(
  env: Record<string, string> = {},
): Promise<INestApplication<App>> {
  // ConfigModule never overrides variables that are already set.
  process.env.POSTGRES_DB = dataSource.options.database as string;
  const previous = Object.fromEntries(
    Object.keys(env).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, env);

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule, TestRoutesModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();

  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return app;
}

async function login(app: INestApplication<App>, who = ADMIN) {
  return request(app.getHttpServer())
    .post('/auth/login')
    .set(CSRF)
    .send({ username: who.email, password: who.password });
}

function cookieOf(response: request.Response): string {
  const cookies = response.headers['set-cookie'] as unknown as string[];
  return cookies[0].split(';')[0];
}

describe('Authentication (integration)', () => {
  let app: INestApplication<App>;
  let config: AuthConfig;
  let tokens: TokenService;

  beforeAll(async () => {
    database = await createTestDatabase();
    dataSource = database.dataSource;
    app = await createApp({ LOGIN_RATE_LIMIT: '1000' });
    config = app.get<AuthConfig>(AUTH_CONFIG);
    tokens = app.get(TokenService);
  }, 60_000);

  afterAll(async () => {
    await app.close();
    await database.drop();
  }, 60_000);

  beforeEach(async () => {
    await dataSource.query('DELETE FROM users');
    for (const [user, role, active] of [
      [ADMIN, 'admin', true],
      [MANAGER, 'manager', true],
      [INACTIVE, 'manager', false],
    ] as const) {
      await dataSource.query(
        'INSERT INTO users (email, password_hash, role, is_active) VALUES ($1, $2, $3, $4)',
        [user.email, hashSync(user.password, 4), role, active],
      );
    }
  });

  describe('login', () => {
    it('answers 200 with the cookie and { accessToken, user }', async () => {
      const response = await login(app);

      expect(response.status).toBe(200);
      const body = response.body as { accessToken: string; user: object };
      expect(typeof body.accessToken).toBe('string');
      expect(body.user).toEqual({ email: ADMIN.email, role: 'admin' });
      expect(Object.keys(body).sort()).toEqual(['accessToken', 'user']);
      expect(cookieOf(response)).toMatch(/^access_token=.+/);
    });

    it('answers 401 with one message for a wrong password, an unknown user and an inactive user', async () => {
      const wrongPassword = await login(app, { ...ADMIN, password: 'mala' });
      const unknown = await login(app, {
        email: 'nadie@prueba.local',
        password: 'x',
      });
      const inactive = await login(app, INACTIVE);

      // Each response carries its own request id; everything else must match.
      const withoutId = (body: object) => ({ ...body, requestId: undefined });
      for (const response of [wrongPassword, unknown, inactive]) {
        expect(response.status).toBe(401);
        expect(withoutId(response.body as object)).toEqual(
          withoutId(wrongPassword.body as object),
        );
        expect(response.headers['set-cookie']).toBeUndefined();
      }
      expect((wrongPassword.body as { message: string }).message).toBe(
        'Credenciales inválidas',
      );
    });

    it.each([
      ['no username', { password: 'x' }],
      ['no password', { username: 'a@b.c' }],
      ['non-text password', { username: 'a@b.c', password: 123 }],
      ['an unexpected field', { username: 'a@b.c', password: 'x', token: 'y' }],
    ])('answers 400 for %s', async (_name, body) => {
      const response = await request(app.getHttpServer())
        .post('/auth/login')
        .set(CSRF)
        .send(body);
      expect(response.status).toBe(400);
    });

    it('accepts the email in other case and with spaces', async () => {
      const response = await login(app, {
        email: ` ${ADMIN.email.toUpperCase()} `,
        password: ADMIN.password,
      });
      expect(response.status).toBe(200);
    });
  });

  describe('token', () => {
    it('is HS256, carries the role and expires as configured', async () => {
      const { accessToken } = (await login(app)).body as {
        accessToken: string;
      };
      const [header, body] = accessToken
        .split('.')
        .slice(0, 2)
        .map(
          (part) =>
            JSON.parse(Buffer.from(part, 'base64url').toString()) as Record<
              string,
              unknown
            >,
        );
      expect(header.alg).toBe('HS256');
      expect(body.role).toBe('admin');
      expect(body.jti).toEqual(expect.any(String));
      expect((body.exp as number) - (body.iat as number)).toBe(
        config.jwtExpiresInSeconds,
      );
    });

    it('ignores X-Jwt-Secret: a token signed with the secret sent is refused', async () => {
      const [{ id }] = await dataSource.query<{ id: string }[]>(
        'SELECT id FROM users WHERE email = $1',
        [ADMIN.email],
      );
      const clientSecret = 'secreto-elegido-por-el-cliente-0123456789';
      const forged = await new JwtService().signAsync(
        { role: 'admin' },
        { secret: clientSecret, subject: id },
      );

      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('X-Jwt-Secret', clientSecret)
        .set('Authorization', `Bearer ${forged}`);
      expect(response.status).toBe(401);
    });

    it('refuses a tampered signature', async () => {
      const { accessToken } = (await login(app)).body as {
        accessToken: string;
      };
      const [h, b, s] = accessToken.split('.');
      const flipped = `${h}.${b}.${s.startsWith('A') ? 'B' : 'A'}${s.slice(1)}`;
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${flipped}`);
      expect(response.status).toBe(401);
    });

    it('refuses a token with alg none', async () => {
      const encode = (value: object) =>
        Buffer.from(JSON.stringify(value)).toString('base64url');
      const [{ id }] = await dataSource.query<{ id: string }[]>(
        'SELECT id FROM users WHERE email = $1',
        [ADMIN.email],
      );
      const unsigned = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
        sub: id,
        role: 'admin',
        exp: 9999999999,
      })}.`;
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${unsigned}`);
      expect(response.status).toBe(401);
    });

    it('refuses a token signed with the right secret but another algorithm', async () => {
      const [{ id }] = await dataSource.query<{ id: string }[]>(
        'SELECT id FROM users WHERE email = $1',
        [ADMIN.email],
      );
      const hs512 = await new JwtService().signAsync(
        { role: 'admin' },
        { secret: config.jwtSecret, algorithm: 'HS512', subject: id },
      );
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${hs512}`);
      expect(response.status).toBe(401);
    });

    it('refuses an expired token', async () => {
      const [{ id }] = await dataSource.query<{ id: string }[]>(
        'SELECT id FROM users WHERE email = $1',
        [ADMIN.email],
      );
      const expired = await new JwtService().signAsync(
        { role: 'admin' },
        { secret: config.jwtSecret, subject: id, expiresIn: -10 },
      );
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${expired}`);
      expect(response.status).toBe(401);
    });
  });

  describe('session cookie', () => {
    it('is HttpOnly, SameSite=Strict, Path=/, with the token lifetime and no Domain', async () => {
      const response = await login(app);
      const cookie = (response.headers['set-cookie'] as unknown as string[])[0];

      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookie).toContain('Path=/');
      expect(cookie).toContain(`Max-Age=${config.jwtExpiresInSeconds}`);
      expect(cookie).not.toMatch(/Domain=/i);
      expect(cookie).not.toContain('Secure');
    });

    it('is Secure when COOKIE_SECURE is true', async () => {
      const secureApp = await createApp({
        LOGIN_RATE_LIMIT: '1000',
        COOKIE_SECURE: 'true',
      });
      try {
        const cookie = (
          (await login(secureApp)).headers['set-cookie'] as unknown as string[]
        )[0];
        expect(cookie).toContain('Secure');
      } finally {
        await secureApp.close();
      }
    });
  });

  describe('protected routes', () => {
    it('answers 401 without a token', async () => {
      const response = await request(app.getHttpServer()).get(
        '/test/protected',
      );
      expect(response.status).toBe(401);
    });

    it('lets a public route through without a session', async () => {
      const response = await request(app.getHttpServer()).get('/test/public');
      expect(response.status).toBe(200);
    });

    it('accepts the token as a Bearer header', async () => {
      const { accessToken } = (await login(app)).body as {
        accessToken: string;
      };
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(response.status).toBe(200);
    });

    it('accepts the token from the cookie', async () => {
      const cookie = cookieOf(await login(app));
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Cookie', cookie);
      expect(response.status).toBe(200);
    });

    it('never reads the token from the request body', async () => {
      const { accessToken } = (await login(app)).body as {
        accessToken: string;
      };
      const response = await request(app.getHttpServer())
        .post('/test/protected')
        .set(CSRF)
        .send({ token: accessToken });
      expect(response.status).toBe(401);
    });
  });

  describe('user revalidated on every request', () => {
    async function tokenFor(who = ADMIN): Promise<string> {
      return ((await login(app, who)).body as { accessToken: string })
        .accessToken;
    }

    it('refuses a token whose user was deactivated', async () => {
      const token = await tokenFor();
      await dataSource.query(
        'UPDATE users SET is_active = false WHERE email = $1',
        [ADMIN.email],
      );
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${token}`);
      expect(response.status).toBe(401);
    });

    it('uses the role stored in the database, not the one in the token', async () => {
      const token = await tokenFor(MANAGER);
      await dataSource.query(
        "UPDATE users SET role = 'admin' WHERE email = $1",
        [MANAGER.email],
      );
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(response.body).toEqual({ email: MANAGER.email, role: 'admin' });
    });

    it('refuses a token whose user was deleted', async () => {
      const token = await tokenFor();
      await dataSource.query('DELETE FROM users WHERE email = $1', [
        ADMIN.email,
      ]);
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${token}`);
      expect(response.status).toBe(401);
    });
  });

  describe('/auth/me and logout', () => {
    it('returns the email and role of the session', async () => {
      const cookie = cookieOf(await login(app, MANAGER));
      const response = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', cookie);
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ email: MANAGER.email, role: 'manager' });
    });

    it('answers 401 on /auth/me without a session', async () => {
      const response = await request(app.getHttpServer()).get('/auth/me');
      expect(response.status).toBe(401);
    });

    it('logout answers 204 and clears the cookie', async () => {
      const cookie = cookieOf(await login(app));
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set(CSRF)
        .set('Cookie', cookie);
      const cleared = (
        response.headers['set-cookie'] as unknown as string[]
      )[0];

      expect(response.status).toBe(204);
      expect(cleared).toMatch(/^access_token=;/);
      expect(cleared).toContain('Path=/');
      expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/);
    });

    it('logout also answers 204 without a session', async () => {
      const response = await request(app.getHttpServer())
        .post('/auth/logout')
        .set(CSRF);
      expect(response.status).toBe(204);
    });

    it('a token issued before logout stays valid until it expires (documented limit)', async () => {
      const [{ id }] = await dataSource.query<{ id: string }[]>(
        'SELECT id FROM users WHERE email = $1',
        [ADMIN.email],
      );
      const { accessToken } = await tokens.issue({ id, role: 'admin' });
      await request(app.getHttpServer()).post('/auth/logout').set(CSRF);
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Authorization', `Bearer ${accessToken}`);
      expect(response.status).toBe(200);
    });
  });

  describe('CSRF defence', () => {
    let cookie: string;
    beforeEach(async () => {
      cookie = cookieOf(await login(app));
    });

    it.each(['post', 'delete'] as const)(
      'refuses %s without X-Requested-With (403)',
      async (method) => {
        const response = await request(app.getHttpServer())
          [method]('/test/protected')
          .set('Cookie', cookie);
        expect(response.status).toBe(403);
      },
    );

    it('refuses a foreign Origin (403)', async () => {
      const response = await request(app.getHttpServer())
        .post('/test/protected')
        .set(CSRF)
        .set('Origin', 'https://evil.example')
        .set('Cookie', cookie);
      expect(response.status).toBe(403);
    });

    it('accepts the Front origin with the header', async () => {
      const response = await request(app.getHttpServer())
        .post('/test/protected')
        .set(CSRF)
        .set('Origin', config.corsOrigin)
        .set('Cookie', cookie);
      expect(response.status).toBe(201);
    });

    it('accepts the header with no Origin (curl, Postman)', async () => {
      const response = await request(app.getHttpServer())
        .delete('/test/protected')
        .set(CSRF)
        .set('Cookie', cookie);
      expect(response.status).toBe(200);
    });

    it('does not require the header on queries', async () => {
      const response = await request(app.getHttpServer())
        .get('/test/protected')
        .set('Origin', 'https://evil.example')
        .set('Cookie', cookie);
      expect(response.status).toBe(200);
    });
  });

  describe('security headers and CORS', () => {
    it('sends helmet headers and hides X-Powered-By', async () => {
      const response = await request(app.getHttpServer()).get('/test/public');
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-powered-by']).toBeUndefined();
    });

    it('allows the configured origin with credentials', async () => {
      const response = await request(app.getHttpServer())
        .get('/test/public')
        .set('Origin', config.corsOrigin);
      expect(response.headers['access-control-allow-origin']).toBe(
        config.corsOrigin,
      );
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('sends no CORS headers to another origin', async () => {
      const response = await request(app.getHttpServer())
        .get('/test/public')
        .set('Origin', 'https://evil.example');
      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});

describe('Login rate limit (integration)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    database = await createTestDatabase();
    dataSource = database.dataSource;
    app = await createApp({ LOGIN_RATE_LIMIT: '3' });
  }, 60_000);

  afterAll(async () => {
    await app.close();
    await database.drop();
  }, 60_000);

  function attempt(forwardedFor?: string) {
    const req = request(app.getHttpServer())
      .post('/auth/login')
      .set(CSRF)
      .send({ username: 'nadie@prueba.local', password: 'x' });
    return forwardedFor ? req.set('X-Forwarded-For', forwardedFor) : req;
  }

  it('answers 429 after too many attempts and still serves other addresses', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 5; i += 1) statuses.push((await attempt()).status);
    expect(statuses).toEqual([401, 401, 401, 429, 429]);

    const blocked = await attempt();
    expect((blocked.body as { message: string }).message).toMatch(/Espera/);

    // The proxy is on loopback, so X-Forwarded-For identifies the real client.
    expect((await attempt('203.0.113.7')).status).toBe(401);
  });
});
