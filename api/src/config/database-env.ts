export interface DatabaseEnv {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
}

const REQUIRED_KEYS = [
  'POSTGRES_DB',
  'POSTGRES_USER',
  'POSTGRES_PASSWORD',
] as const;

/** Reads and validates the database settings from the environment. */
export function readDatabaseEnv(env: NodeJS.ProcessEnv): DatabaseEnv {
  const missing = REQUIRED_KEYS.filter((key) => !env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno en .env: ${missing.join(', ')}`,
    );
  }

  const port = Number(env.POSTGRES_PORT ?? 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `POSTGRES_PORT no es un puerto válido: ${env.POSTGRES_PORT}`,
    );
  }

  return {
    host: env.POSTGRES_HOST?.trim() || 'localhost',
    port,
    database: env.POSTGRES_DB as string,
    username: env.POSTGRES_USER as string,
    password: env.POSTGRES_PASSWORD as string,
  };
}
