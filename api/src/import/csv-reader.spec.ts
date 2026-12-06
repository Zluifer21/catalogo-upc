import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CsvFileNotFoundError, InvalidCsvError } from './csv-errors';
import { EXPECTED_HEADER, parseCsv, readCsvFile } from './csv-reader';
import { evaluateRows } from './rules/evaluate-rows';
import { REASONS } from './rules/validate-row';

const BOM = String.fromCharCode(0xfeff);
const HEADER = EXPECTED_HEADER.join(',');
const GOOD =
  '2,Leche Entera 1L,778100434956,LAC,LAC-LEC,2026-01-19T13:52:50Z,2026-01-31T14:36:50Z,mrivera,kmartinez';

describe('parseCsv', () => {
  it('numbers rows from line 2, the header being line 1', () => {
    const rows = parseCsv(`${HEADER}\n${GOOD}\n${GOOD}\n`);
    expect(rows.map((row) => row.lineNumber)).toEqual([2, 3]);
  });

  it('ignores a UTF-8 byte order mark', () => {
    const rows = parseCsv(`${BOM}${HEADER}\n${GOOD}\n`);
    expect(rows).toHaveLength(1);
  });

  it('accepts Windows line endings', () => {
    const rows = parseCsv(`${HEADER}\r\n${GOOD}\r\n`);
    expect(rows[0].fields).toHaveLength(9);
  });

  it('keeps a row with extra columns and lets validation reject it', () => {
    const extra =
      '3,Galletas, Vainilla 120g,762389568662,SNK,SNK-GAL,2026-05-01T15:26:47Z,2026-08-17T22:46:47Z,dhernandez,jlopez';
    const rows = parseCsv(`${HEADER}\n${GOOD}\n${extra}\n${GOOD}\n`);

    expect(rows).toHaveLength(3);
    expect(rows[1].fields).toHaveLength(10);

    const evaluated = evaluateRows(rows);
    expect(evaluated.map((row) => row.status)).toEqual([
      'loaded',
      'rejected',
      'duplicate',
    ]);
    expect(evaluated[1].reasons).toEqual([REASONS.WRONG_COLUMN_COUNT]);
  });

  it('skips blank lines but keeps the real line numbers', () => {
    const rows = parseCsv(`${HEADER}\n\n${GOOD}\n`);
    expect(rows.map((row) => row.lineNumber)).toEqual([3]);
  });

  it('counts the lines of a quoted field that spans several lines', () => {
    const multiline = `4,"Linea uno\nlinea dos",111111111111,LAC,LAC-LEC,2026-01-19T13:52:50Z,2026-01-31T14:36:50Z,a,b`;
    const rows = parseCsv(`${HEADER}\n${multiline}\n${GOOD}\n`);
    expect(rows.map((row) => row.lineNumber)).toEqual([2, 4]);
  });

  it('counts CRLF as one line break, also inside a quoted field', () => {
    const multiline = `4,"Linea uno\r\nlinea dos",111111111111,LAC,LAC-LEC,2026-01-19T13:52:50Z,2026-01-31T14:36:50Z,a,b`;
    const rows = parseCsv(
      `${HEADER}\r\n${multiline}\r\n${GOOD}\r\n${GOOD}\r\n`,
    );
    expect(rows.map((row) => row.lineNumber)).toEqual([2, 4, 5]);
  });

  it('keeps the real line numbers when the line endings are mixed', () => {
    const rows = parseCsv(`${HEADER}\n${GOOD}\n${GOOD}\r\n${GOOD}\n`);
    expect(rows.map((row) => row.lineNumber)).toEqual([2, 3, 4]);
  });

  it('keeps a quote inside an unquoted field as text', () => {
    const inch = `5,Tubo 2" PVC,222222222222,LAC,LAC-LEC,2026-01-19T13:52:50Z,2026-01-31T14:36:50Z,a,b`;
    const rows = parseCsv(`${HEADER}\n${GOOD}\n${inch}\n${GOOD}\n`);

    expect(rows).toHaveLength(3);
    expect(rows[1].fields[1]).toBe('Tubo 2" PVC');
    expect(rows.map((row) => row.lineNumber)).toEqual([2, 3, 4]);
  });

  it('fails the file, with a clear message, when a quote is never closed', () => {
    expect(() => parseCsv(`${HEADER}\n5,"sin cerrar,x\n${GOOD}\n`)).toThrow(
      'El archivo CSV no se pudo interpretar',
    );
  });

  it('rejects a file whose header is not the expected one', () => {
    expect(() => parseCsv(`Id,Nombre\n1,x\n`)).toThrow(InvalidCsvError);
    expect(() => parseCsv(`Id,Nombre\n1,x\n`)).toThrow(
      'El encabezado del CSV no coincide',
    );
  });

  it('rejects an empty file', () => {
    expect(() => parseCsv('')).toThrow(InvalidCsvError);
  });
});

describe('readCsvFile', () => {
  let directory: string;

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'catalogo-csv-'));
  });

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('reads a file from disk', async () => {
    const path = join(directory, 'ok.csv');
    await writeFile(path, `${HEADER}\n${GOOD}\n`);
    expect(await readCsvFile(path)).toHaveLength(1);
  });

  it('reports the expected path when the file does not exist', async () => {
    const path = join(directory, 'no-existe.csv');
    const attempt = readCsvFile(path);
    await expect(attempt).rejects.toBeInstanceOf(CsvFileNotFoundError);
    await expect(attempt).rejects.toThrow(path);
  });

  it('reports a path that is a directory instead of a file', async () => {
    await expect(readCsvFile(directory)).rejects.toBeInstanceOf(
      InvalidCsvError,
    );
  });
});
