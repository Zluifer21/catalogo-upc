import type { DataSourceOptions } from 'typeorm';
import type { DatabaseEnv } from '../config/database-env';
import { ENTITIES, MIGRATIONS } from './entities';

/**
 * Connection options shared by the Nest application and the TypeORM CLI.
 * `synchronize` stays off: the schema only changes through migrations.
 */
export function buildDataSourceOptions(db: DatabaseEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: db.host,
    port: db.port,
    database: db.database,
    username: db.username,
    password: db.password,
    entities: ENTITIES,
    migrations: MIGRATIONS,
    synchronize: false,
  };
}
