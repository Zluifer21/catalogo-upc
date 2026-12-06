import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Products created through the API do not come from the CSV, so they have no
 * source id (D-44). Only the products loaded from the CSV keep theirs.
 */
export class AllowNullSourceId1765000000001 implements MigrationInterface {
  name = 'AllowNullSourceId1765000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE products ALTER COLUMN source_id DROP NOT NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // Products created through the API have no source id and would block the
    // constraint, so the revert refuses to continue instead of inventing values.
    const rows = (await queryRunner.query(
      `SELECT count(*)::int AS missing FROM products WHERE source_id IS NULL`,
    )) as { missing: number }[];
    const missing = rows[0].missing;
    if (missing > 0) {
      throw new Error(
        `No se puede revertir: ${missing} producto(s) creados desde la API no tienen Id de origen.`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE products ALTER COLUMN source_id SET NOT NULL`,
    );
  }
}
