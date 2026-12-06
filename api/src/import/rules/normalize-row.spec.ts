import { normalizeRow } from './normalize-row';

const VALID = [
  '2',
  'Leche Entera 1L',
  '778100434956',
  'LAC',
  'LAC-LEC',
  '2026-01-19T13:52:50Z',
  '2026-01-31T14:36:50Z',
  'mrivera',
  'kmartinez',
];

function withField(index: number, value: string): string[] {
  const fields = [...VALID];
  fields[index] = value;
  return fields;
}

describe('normalizeRow', () => {
  it('leaves a clean row unchanged', () => {
    const result = normalizeRow(VALID);
    expect(result.changed).toBe(false);
    expect(result.fields).toEqual(VALID);
  });

  it('trims spaces around the UPC and flags the row as changed', () => {
    const result = normalizeRow(withField(2, ' 863794026546 '));
    expect(result.fields[2]).toBe('863794026546');
    expect(result.changed).toBe(true);
  });

  it('upper-cases category and subcategory codes', () => {
    const fields = withField(3, 'lac');
    fields[4] = 'lac-yog';
    const result = normalizeRow(fields);
    expect(result.fields[3]).toBe('LAC');
    expect(result.fields[4]).toBe('LAC-YOG');
    expect(result.changed).toBe(true);
  });

  it('does not upper-case other fields', () => {
    const result = normalizeRow(withField(7, 'mrivera'));
    expect(result.fields[7]).toBe('mrivera');
    expect(result.changed).toBe(false);
  });

  it('does not complete or correct a malformed UPC', () => {
    expect(normalizeRow(withField(2, '10433218194')).fields[2]).toBe(
      '10433218194',
    );
    expect(normalizeRow(withField(2, '4.24E+11')).fields[2]).toBe('4.24E+11');
    expect(normalizeRow(withField(2, '32871O122691')).fields[2]).toBe(
      '32871O122691',
    );
  });

  it('does not reinterpret a row with the wrong number of columns', () => {
    const extra = [...VALID.slice(0, 3), 'lac', 'x', ...VALID.slice(4)];
    const result = normalizeRow(extra);
    expect(result.fields).toHaveLength(10);
    expect(result.fields[3]).toBe('lac');
  });
});
