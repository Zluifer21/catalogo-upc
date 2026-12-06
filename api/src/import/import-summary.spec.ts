import { buildSummary, type PersistedRow } from './import-summary';
import { formatSummary } from './format-summary';
import type { EvaluatedRow } from './rules/types';

function persisted(
  lineNumber: number,
  status: PersistedRow['status'],
  reasons: string[] = [],
): PersistedRow {
  const row: EvaluatedRow = {
    lineNumber,
    raw: [],
    status: status === 'existing' ? 'loaded' : status,
    reasons,
  };
  return { row, status, reasons, productId: null };
}

const CREATED = { categories: 5, subcategories: 17, products: 107, users: 2 };

describe('buildSummary', () => {
  const summary = buildSummary(
    7,
    [
      persisted(2, 'loaded'),
      persisted(3, 'normalized'),
      persisted(4, 'existing', ['ya existe']),
      persisted(5, 'duplicate', ['UPC repetido de la línea 2']),
      persisted(6, 'rejected', ['UPC inválido']),
    ],
    CREATED,
  );

  it('counts each outcome, treating normalized rows as loaded too', () => {
    expect(summary).toMatchObject({
      runId: 7,
      rowsRead: 5,
      loaded: 2,
      normalized: 1,
      existing: 1,
      duplicate: 1,
      rejected: 1,
      created: CREATED,
    });
  });

  it('lists only rejected and duplicate rows, with their reasons', () => {
    expect(summary.flaggedRows).toEqual([
      {
        lineNumber: 5,
        status: 'duplicate',
        reasons: ['UPC repetido de la línea 2'],
      },
      { lineNumber: 6, status: 'rejected', reasons: ['UPC inválido'] },
    ]);
  });
});

describe('formatSummary', () => {
  it('prints the counts and the flagged rows in Spanish', () => {
    const text = formatSummary(
      buildSummary(
        1,
        [
          persisted(2, 'normalized'),
          persisted(3, 'duplicate', ['UPC repetido de la línea 2']),
          persisted(4, 'rejected', ['UPC inválido', 'fecha de alta inválida']),
        ],
        CREATED,
      ),
    );

    expect(text).toContain('Filas leídas');
    expect(text).toContain('(1 normalizadas)');
    expect(text).toContain('Línea 3 (duplicada): UPC repetido de la línea 2');
    expect(text).toContain(
      'Línea 4 (rechazada): UPC inválido; fecha de alta inválida',
    );
  });

  it('omits the flagged section when every row was loaded', () => {
    const text = formatSummary(
      buildSummary(1, [persisted(2, 'loaded')], CREATED),
    );
    expect(text).not.toContain('rechazadas o duplicadas');
    expect(text).not.toContain('normalizadas)');
  });
});
