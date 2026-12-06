/** The CSV file does not exist at the configured path. */
export class CsvFileNotFoundError extends Error {
  constructor(readonly path: string) {
    super(`No se encontró el archivo CSV en la ruta: ${path}`);
    this.name = 'CsvFileNotFoundError';
  }
}

/** The CSV file exists but cannot be used (unreadable, wrong header, bad quoting). */
export class InvalidCsvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidCsvError';
  }
}
