import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { REPO_ROOT } from '../src/config/env-file';
import { CsvFileNotFoundError } from '../src/import/csv-errors';
import { ImportService } from '../src/import/import.service';
import { SeedUsersService } from '../src/users/seed-users.service';
import { createTestDatabase, type TestDatabase } from './support/test-database';

const CSV_PATH = join(REPO_ROOT, 'data', 'productos.csv');

const SEED_ENV = {
  SEED_ADMIN_EMAIL: 'admin@prueba.local',
  SEED_ADMIN_PASSWORD: 'Admin123!',
  SEED_MANAGER_EMAIL: 'manager@prueba.local',
  SEED_MANAGER_PASSWORD: 'Manager123!',
};

function serviceWith(dataSource: DataSource, env: Record<string, string>) {
  const seedUsers = new SeedUsersService(new ConfigService(env));
  return new ImportService(dataSource, seedUsers);
}

async function query<T>(dataSource: DataSource, sql: string): Promise<T[]> {
  return dataSource.query<T[]>(sql);
}

async function count(dataSource: DataSource, table: string): Promise<number> {
  const [row] = await query<{ total: number }>(
    dataSource,
    `SELECT count(*)::int AS total FROM ${table}`,
  );
  return row.total;
}

describe('ImportService against a real database', () => {
  let database: TestDatabase;
  let dataSource: DataSource;

  beforeAll(async () => {
    database = await createTestDatabase();
    dataSource = database.dataSource;
  }, 60_000);

  afterAll(async () => {
    await database.drop();
  }, 60_000);

  beforeEach(async () => {
    await dataSource.query(
      'TRUNCATE import_rows, import_runs, products, subcategories, categories, users RESTART IDENTITY CASCADE',
    );
  });

  it('loads data/productos.csv into an empty database', async () => {
    const summary = await serviceWith(dataSource, SEED_ENV).importFile(
      CSV_PATH,
    );

    expect(summary).toMatchObject({
      rowsRead: 120,
      loaded: 107,
      normalized: 2,
      existing: 0,
      duplicate: 2,
      rejected: 11,
      created: { categories: 5, subcategories: 17, products: 107, users: 2 },
    });
    expect(await count(dataSource, 'categories')).toBe(5);
    expect(await count(dataSource, 'subcategories')).toBe(17);
    expect(await count(dataSource, 'products')).toBe(107);
    expect(await count(dataSource, 'import_rows')).toBe(120);
  });

  it('keeps the leading zero of a UPC and the audit dates in UTC', async () => {
    await serviceWith(dataSource, SEED_ENV).importFile(CSV_PATH);

    const [zero] = await query<{ upc_code: string }>(
      dataSource,
      `SELECT upc_code FROM products WHERE source_id = 102`,
    );
    expect(zero.upc_code).toBe('010433218194');

    const [first] = await query<{ date_added: Date; added_by: string }>(
      dataSource,
      `SELECT date_added, added_by FROM products WHERE source_id = 1`,
    );
    expect(first.date_added.toISOString()).toBe('2025-11-26T17:03:38.000Z');
    expect(first.added_by).toBe('dhernandez');
  });

  it('stores the initial users with a hash, never the plain password', async () => {
    await serviceWith(dataSource, SEED_ENV).importFile(CSV_PATH);

    const users = await query<{
      email: string;
      role: string;
      password_hash: string;
    }>(
      dataSource,
      'SELECT email, role, password_hash FROM users ORDER BY role',
    );

    expect(users.map((user) => [user.email, user.role])).toEqual([
      ['admin@prueba.local', 'admin'],
      ['manager@prueba.local', 'manager'],
    ]);
    for (const user of users) {
      expect(user.password_hash).toMatch(/^\$2[aby]\$10\$/);
      expect(Object.values(SEED_ENV)).not.toContain(user.password_hash);
    }
  });

  it('does not create anything on a second run and marks rows as existing', async () => {
    const service = serviceWith(dataSource, SEED_ENV);
    await service.importFile(CSV_PATH);
    const second = await service.importFile(CSV_PATH);

    expect(second).toMatchObject({
      loaded: 0,
      existing: 107,
      duplicate: 2,
      rejected: 11,
      created: { categories: 0, subcategories: 0, products: 0, users: 0 },
    });
    expect(await count(dataSource, 'products')).toBe(107);
    expect(await count(dataSource, 'users')).toBe(2);
    expect(await count(dataSource, 'import_rows')).toBe(240);
  });

  it('keeps the values of a product edited after the first load', async () => {
    const service = serviceWith(dataSource, SEED_ENV);
    await service.importFile(CSV_PATH);
    await dataSource.query(
      `UPDATE products SET upc_description = 'EDITADO' WHERE source_id = 1`,
    );

    await service.importFile(CSV_PATH);

    const [product] = await query<{ upc_description: string }>(
      dataSource,
      `SELECT upc_description FROM products WHERE source_id = 1`,
    );
    expect(product.upc_description).toBe('EDITADO');
  });

  it('points duplicate rows to the product of the original row', async () => {
    await serviceWith(dataSource, SEED_ENV).importFile(CSV_PATH);

    const rows = await query<{ line_number: number; source_id: number }>(
      dataSource,
      `SELECT r.line_number, p.source_id
         FROM import_rows r JOIN products p ON p.id = r.product_id
        WHERE r.status = 'duplicate' ORDER BY r.line_number`,
    );

    expect(rows).toEqual([
      { line_number: 11, source_id: 9 },
      { line_number: 17, source_id: 2 },
    ]);
  });

  it('leaves nothing behind when a step fails midway', async () => {
    const failingSeedUsers = {
      readConfiguredUsers: () => [],
      seed: () => Promise.reject(new Error('fallo simulado')),
    } as unknown as SeedUsersService;
    const service = new ImportService(dataSource, failingSeedUsers);

    await expect(service.importFile(CSV_PATH)).rejects.toThrow(
      'fallo simulado',
    );

    for (const table of [
      'categories',
      'subcategories',
      'products',
      'users',
      'import_runs',
      'import_rows',
    ]) {
      expect(await count(dataSource, table)).toBe(0);
    }
  });

  it('fails before touching the database when the users config is incomplete', async () => {
    const withoutPasswords = { ...SEED_ENV, SEED_ADMIN_PASSWORD: '' };

    await expect(
      serviceWith(dataSource, withoutPasswords).importFile(CSV_PATH),
    ).rejects.toThrow('SEED_ADMIN_PASSWORD');

    expect(await count(dataSource, 'import_runs')).toBe(0);
  });

  it('quarantines a row with a NUL character instead of aborting the load', async () => {
    const summary = await serviceWith(dataSource, SEED_ENV).importRows([
      {
        lineNumber: 2,
        fields: [
          '1',
          'Leche\u0000',
          '111111111111',
          'LAC',
          'LAC-LEC',
          '2026-01-19T13:52:50Z',
          '2026-01-31T14:36:50Z',
          'a',
          'b',
        ],
      },
      {
        lineNumber: 3,
        fields: [
          '2',
          'Yogur',
          '222222222222',
          'LAC',
          'LAC-YOG',
          '2026-01-19T13:52:50Z',
          '2026-01-31T14:36:50Z',
          'a',
          'b',
        ],
      },
    ]);

    expect(summary).toMatchObject({ loaded: 1, rejected: 1 });
    expect(await count(dataSource, 'import_rows')).toBe(2);
  });

  it('does not touch the database when the CSV does not exist', async () => {
    await expect(
      serviceWith(dataSource, SEED_ENV).importFile(
        join(REPO_ROOT, 'no-existe.csv'),
      ),
    ).rejects.toBeInstanceOf(CsvFileNotFoundError);

    expect(await count(dataSource, 'import_runs')).toBe(0);
  });
});
