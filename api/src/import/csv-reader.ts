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
  /** The record exactly as written in the file, line breaks included. */
  raw: string;
  record: string[];
}

/** CRLF counts as one break, like editors do; csv-parse counts it differently. */
const LINE_BREAK = /\r\n|\n|\r/g;

function countLineBreaks(text: string): number {
  return text.match(LINE_BREAK)?.length ?? 0;
}

function matchesExpectedHeader(record: readonly string[]): boolean {
  return (
    record.length === EXPECTED_HEADER.length &&
    record.every((name, index) => name.trim() === EXPECTED_HEADER[index])
  );
}

/**
 * Parses the CSV tolerantly: a UTF-8 BOM is ignored, rows with a different
 * number of columns are kept so they reach validation and go to quarantine,
 * and a quote inside an unquoted field (an inch mark, for example) is kept as
 * text. Quotes that are never closed still fail the whole file, because the
 * rest of it can no longer be told apart. The header is line 1.
 */
export function parseCsv(content: string | Buffer): RawRow[] {
  const text = (
    typeof content === 'string' ? content : content.toString('utf8')
  ).replace(/^\uFEFF/, '');

  let records: ParsedRecord[];
  try {
    // csv-parse types do not describe the shape returned when `raw` is on.
    records = parse(text, {
      relax_column_count: true,
      relax_quotes: true,
      skip_empty_lines: true,
      raw: true,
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

  // Records appear in order: advance a cursor to the end of each one and count
  // line breaks ourselves, so the numbers match what an editor shows whatever
  // the line endings are. `line` is the line number at `cursor`.
  let cursor = 0;
  let line = 1;
  const locate = (parsed: ParsedRecord): number => {
    // csv-parse adds blank lines and half a CRLF around `raw`; only the part
    // between the first and last character of the record matters here.
    const body = parsed.raw.replace(/^[\r\n]+|[\r\n]+$/g, '');
    const start = text.indexOf(body, cursor);
    if (start < 0) {
      throw new InvalidCsvError(
        'No se pudo determinar la línea de una fila del CSV',
      );
    }
    const startLine = line + countLineBreaks(text.slice(cursor, start));
    cursor = start + body.length;
    line = startLine + countLineBreaks(body);
    return startLine;
  };

  locate(header);
  return data.map((parsed) => ({
    lineNumber: locate(parsed),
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
