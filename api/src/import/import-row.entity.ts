import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Product } from '../catalog/product.entity';
import { ImportRun } from './import-run.entity';

export type ImportRowStatus =
  'loaded' | 'normalized' | 'rejected' | 'duplicate' | 'existing';

/** Audit record of one CSV row: nothing in the file is ever lost. */
@Entity({ name: 'import_rows' })
@Unique(['runId', 'lineNumber'])
export class ImportRow {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  @Column({ name: 'run_id', type: 'integer' })
  runId!: number;

  @ManyToOne(() => ImportRun, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'run_id' })
  run?: ImportRun;

  /** Line in the CSV file; the header is line 1. */
  @Column({ name: 'line_number', type: 'integer' })
  lineNumber!: number;

  @Column({ type: 'jsonb' })
  raw!: unknown;

  @Column({ type: 'varchar', length: 20 })
  status!: ImportRowStatus;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  reasons!: string[];

  @Column({ name: 'product_id', type: 'integer', nullable: true })
  productId!: number | null;

  @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'product_id' })
  product?: Product | null;
}
