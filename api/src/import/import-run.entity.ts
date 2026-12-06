import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** One execution of the CSV import. */
@Entity({ name: 'import_runs' })
export class ImportRun {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt!: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  summary!: Record<string, unknown> | null;
}
