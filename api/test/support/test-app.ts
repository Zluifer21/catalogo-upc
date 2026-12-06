import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import type { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { TestRoutesModule } from './test-routes';

export const ADMIN = { email: 'admin@prueba.local', password: 'Admin123!' };
export const MANAGER = {
  email: 'manager@prueba.local',
  password: 'Manager123!',
};
export const INACTIVE = { email: 'baja@prueba.local', password: 'Baja123!' };

/** The header the API asks for on every state-changing request. */
export const CSRF = { 'X-Requested-With': 'e2e' };

export type TestApp = INestApplication<App>;

/**
 * Starts the real application (AppModule configured by configureApp, as in
 * main.ts) on the given throwaway database, plus the test routes.
 */
export async function createTestApp(
  dataSource: DataSource,
  env: Record<string, string> = {},
): Promise<TestApp> {
  // ConfigModule never overrides variables that are already set.
  process.env.POSTGRES_DB = dataSource.options.database as string;
  const previous = Object.fromEntries(
    Object.keys(env).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, env);

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule, TestRoutesModule],
  }).compile();
  const app = moduleRef.createNestApplication<TestApp>();
  configureApp(app);
  await app.init();

  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return app;
}

export function login(app: TestApp, who = ADMIN) {
  return request(app.getHttpServer())
    .post('/auth/login')
    .set(CSRF)
    .send({ username: who.email, password: who.password });
}

export function cookieOf(response: request.Response): string {
  const cookies = response.headers['set-cookie'] as unknown as string[];
  return cookies[0].split(';')[0];
}
