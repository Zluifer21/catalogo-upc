import { Entity, OneToMany, PrimaryColumn } from 'typeorm';
import { SubCategory } from './subcategory.entity';

/** Top level of the catalog. The code is both the identifier and the name. */
@Entity({ name: 'categories' })
export class Category {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  code!: string;

  @OneToMany(() => SubCategory, (subCategory) => subCategory.category)
  subCategories?: SubCategory[];
}
