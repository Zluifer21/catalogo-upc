import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { DataSource } from 'typeorm';
import { readDatabaseEnv } from '../../src/config/database-env';
import { ENV_FILE_PATH } from '../../src/config/env-file';
import { buildDataSourceOptions } from '../../src/database/data-source-options';

export interface TestDatabase {
  dataSource: DataSource;
  drop: () => Promise<void>;
}

/**
 * Creates a throwaway database, migrated with the real migrations, so the
 * integration tests never touch the development data.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  // Variables already set in the environment win over the .env file.
  const env = readDatabaseEnv({
    ...parseEnv(readFileSync(ENV_FILE_PATH, 'utf8')),
    ...process.env,
  });
  const name = `catalogo_test_${process.pid}_${Date.now()}`;

  const admin = new DataSource({
    ...buildDataSourceOptions({ ...env, database: 'postgres' }),
    entities: [],
    migrations: [],
  });
  await admin.initialize();
  await admin.query(`CREATE DATABASE "${name}"`);
  await admin.destroy();

  const dataSource = new DataSource(
    buildDataSourceOptions({ ...env, database: name }),
  );
  await dataSource.initialize();
  await dataSource.runMigrations();

  return {
    dataSource,
    drop: async () => {
      await dataSource.destroy();
      await admin.initialize();
      await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await admin.destroy();
    },
  };
}
