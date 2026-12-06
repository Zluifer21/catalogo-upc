import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
} from 'typeorm';
import { Category } from './category.entity';
import { Product } from './product.entity';

/** Belongs to exactly one category; its code is unique across the catalog. */
@Entity({ name: 'subcategories' })
export class SubCategory {
  @PrimaryColumn({ type: 'varchar', length: 30 })
  code!: string;

  @Column({ name: 'category_code', type: 'varchar', length: 20 })
  categoryCode!: string;

  @ManyToOne(() => Category, (category) => category.subCategories, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'category_code' })
  category?: Category;

  @OneToMany(() => Product, (product) => product.subCategory)
  products?: Product[];
}
