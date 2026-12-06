import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SubCategory } from './subcategory.entity';

/**
 * A catalog product. `upcCode` is CHAR(12) so leading zeros survive; the
 * 12-digit format and uniqueness are enforced by the database itself.
 */
@Entity({ name: 'products' })
export class Product {
  @PrimaryGeneratedColumn('identity')
  id!: number;

  /**
   * Id found in the source CSV. Not unique: the CSV repeats some ids. Null for
   * products created through the API, which do not come from a CSV (D-44).
   */
  @Column({ name: 'source_id', type: 'integer', nullable: true })
  sourceId!: number | null;

  @Column({ name: 'upc_code', type: 'char', length: 12, unique: true })
  upcCode!: string;

  @Column({ name: 'upc_description', type: 'varchar', length: 200 })
  upcDescription!: string;

  @Column({ name: 'subcategory_code', type: 'varchar', length: 30 })
  subcategoryCode!: string;

  @ManyToOne(() => SubCategory, (subCategory) => subCategory.products, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subcategory_code' })
  subCategory?: SubCategory;

  @Column({ name: 'date_added', type: 'timestamptz' })
  dateAdded!: Date;

  @Column({ name: 'updated_date', type: 'timestamptz' })
  updatedDate!: Date;

  @Column({ name: 'added_by', type: 'varchar', length: 100 })
  addedBy!: string;

  @Column({ name: 'modified_by', type: 'varchar', length: 100 })
  modifiedBy!: string;
}
