import type { ImportSummary } from './import-summary';

const STATUS_LABEL: Record<'rejected' | 'duplicate', string> = {
  rejected: 'rechazada',
  duplicate: 'duplicada',
};

function line(label: string, value: number, note = ''): string {
  return `  ${label.padEnd(20)}${String(value).padStart(5)}${note}`;
}

/** Text shown at the end of the load, in Spanish for the person running it. */
export function formatSummary(summary: ImportSummary): string {
  const { created } = summary;
  const lines = [
    'Carga finalizada',
    line('Filas leídas', summary.rowsRead),
    line(
      'Cargadas',
      summary.loaded,
      summary.normalized > 0 ? ` (${summary.normalized} normalizadas)` : '',
    ),
    line('Ya existentes', summary.existing),
    line('Duplicadas', summary.duplicate),
    line('Rechazadas', summary.rejected),
    '',
    'Creados en esta carga',
    line('Categorías', created.categories),
    line('Subcategorías', created.subcategories),
    line('Productos', created.products),
    line('Usuarios', created.users),
  ];

  if (summary.flaggedRows.length > 0) {
    lines.push('', 'Filas rechazadas o duplicadas');
    for (const row of summary.flaggedRows) {
      lines.push(
        `  Línea ${row.lineNumber} (${STATUS_LABEL[row.status]}): ${row.reasons.join('; ')}`,
      );
    }
  }
  return lines.join('\n');
}
