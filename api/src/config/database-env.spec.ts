import { readDatabaseEnv } from './database-env';

const valid = {
  POSTGRES_DB: 'db',
  POSTGRES_USER: 'user',
  POSTGRES_PASSWORD: 'secret',
};

describe('readDatabaseEnv', () => {
  it('uses localhost and 5432 by default', () => {
    expect(readDatabaseEnv(valid)).toEqual({
      host: 'localhost',
      port: 5432,
      database: 'db',
      username: 'user',
      password: 'secret',
    });
  });

  it('reads host and port when provided', () => {
    const db = readDatabaseEnv({
      ...valid,
      POSTGRES_HOST: 'db.internal',
      POSTGRES_PORT: '6543',
    });
    expect(db.host).toBe('db.internal');
    expect(db.port).toBe(6543);
  });

  it('lists every missing variable', () => {
    expect(() => readDatabaseEnv({ POSTGRES_DB: 'db' })).toThrow(
      'Faltan variables de entorno en .env: POSTGRES_USER, POSTGRES_PASSWORD',
    );
  });

  it('rejects an invalid port', () => {
    expect(() => readDatabaseEnv({ ...valid, POSTGRES_PORT: 'abc' })).toThrow(
      'POSTGRES_PORT no es un puerto válido',
    );
  });
});
