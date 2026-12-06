import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SeedUsersService } from '../users/seed-users.service';
import { loadCatalog, saveImportRows } from './catalog-loader';
import { readCsvFile } from './csv-reader';
import { ImportRun } from './import-run.entity';
import { buildSummary, type ImportSummary } from './import-summary';
import { evaluateRows } from './rules/evaluate-rows';
import type { RawRow } from './rules/types';

/** Runs the initial load: evaluates the rows and persists them atomically. */
@Injectable()
export class ImportService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly seedUsers: SeedUsersService,
  ) {}

  /** The file is read first, so a missing CSV never touches the database. */
  async importFile(path: string): Promise<ImportSummary> {
    return this.importRows(await readCsvFile(path));
  }

  /**
   * One transaction for the whole load, including the audit tables: if
   * anything fails, nothing is left behind. Rejected rows are an expected
   * outcome and never abort the load.
   */
  async importRows(rows: readonly RawRow[]): Promise<ImportSummary> {
    const evaluated = evaluateRows(rows);
    const users = this.seedUsers.readConfiguredUsers();

    return this.dataSource.transaction(async (manager) => {
      const insertedRun = await manager.insert(ImportRun, {
        startedAt: new Date(),
      });
      const runId = (insertedRun.identifiers[0] as { id: number }).id;

      const catalog = await loadCatalog(manager, evaluated);
      const usersCreated = await this.seedUsers.seed(manager, users);
      await saveImportRows(manager, runId, catalog.rows);

      const summary = buildSummary(runId, catalog.rows, {
        categories: catalog.categoriesCreated,
        subcategories: catalog.subcategoriesCreated,
        products: catalog.productsCreated,
        users: usersCreated,
      });
      await manager.update(ImportRun, runId, {
        finishedAt: new Date(),
        summary: { ...summary },
      });
      return summary;
    });
  }
}
