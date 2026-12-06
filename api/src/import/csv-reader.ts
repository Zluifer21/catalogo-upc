import { readFile } from 'node:fs/promises';
import { parse } from 'csv-parse/sync';
import { CsvFileNotFoundError, InvalidCsvError } from './csv-errors';
import type { RawRow } from './rules/types';

export const EXPECTED_HEADER = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

interface ParsedRecord {
  record: string[];
  info: { lines: number };
}

function matchesExpectedHeader(record: readonly string[]): boolean {
  return (
    record.length === EXPECTED_HEADER.length &&
    record.every((name, index) => name.trim() === EXPECTED_HEADER[index])
  );
}

/** Line where a record starts; `info.lines` is the line where it ends. */
function startLine(parsed: ParsedRecord): number {
  const embeddedNewlines = parsed.record.reduce(
    (total, field) => total + field.split('\n').length - 1,
    0,
  );
  return parsed.info.lines - embeddedNewlines;
}

/**
 * Parses the CSV tolerantly: a UTF-8 BOM is ignored and rows with a different
 * number of columns are kept, so they reach validation and go to quarantine
 * instead of aborting the whole load. The header is line 1.
 */
export function parseCsv(content: string | Buffer): RawRow[] {
  let records: ParsedRecord[];
  try {
    // csv-parse types do not describe the shape returned when `info` is on.
    records = parse(content, {
      bom: true,
      relax_column_count: true,
      skip_empty_lines: true,
      info: true,
    }) as unknown as ParsedRecord[];
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new InvalidCsvError(
      `El archivo CSV no se pudo interpretar: ${reason}`,
    );
  }

  const [header, ...data] = records;
  if (!header || !matchesExpectedHeader(header.record)) {
    throw new InvalidCsvError(
      `El encabezado del CSV no coincide con las columnas esperadas: ${EXPECTED_HEADER.join(',')}`,
    );
  }

  return data.map((parsed) => ({
    lineNumber: startLine(parsed),
    fields: parsed.record,
  }));
}

/** Reads and parses the CSV file; fails clearly when it does not exist. */
export async function readCsvFile(path: string): Promise<RawRow[]> {
  let content: Buffer;
  try {
    content = await readFile(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new CsvFileNotFoundError(path);
    }
    const reason = error instanceof Error ? error.message : String(error);
    throw new InvalidCsvError(
      `No se pudo leer el archivo CSV (${path}): ${reason}`,
    );
  }
  return parseCsv(content);
}
