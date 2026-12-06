function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

/** Turns a startup failure into a clear message for whoever runs the command. */
export function describeStartupError(error: unknown): string {
  const nested = error instanceof AggregateError ? error.errors : [];
  const codes = [errorCode(error), ...nested.map(errorCode)];

  if (codes.includes('ECONNREFUSED')) {
    return (
      'No se pudo conectar con PostgreSQL. ¿Está levantada la base de datos? ' +
      'Ejecuta: docker compose up -d --wait'
    );
  }
  if (codes.includes('42P01')) {
    return (
      'Faltan las tablas de la base de datos. ¿Se aplicaron las migraciones? ' +
      'Ejecuta: npm run migration:run'
    );
  }
  return error instanceof Error ? error.message : String(error);
}
