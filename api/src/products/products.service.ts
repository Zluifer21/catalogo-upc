import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { Category } from '../catalog/category.entity';
import { MAX_INTEGER } from '../catalog/product-rules';
import { Product } from '../catalog/product.entity';
import { SubCategory } from '../catalog/subcategory.entity';
import type { ListProductsQuery } from './dto/list-products.query';
import type { ProductInputDto } from './dto/product-input.dto';
import {
  currentSecond,
  toProductView,
  type ProductPage,
  type ProductView,
} from './product.view';

const UPC_UNIQUE_CONSTRAINT = 'uq_products_upc_code';
const POSTGRES_UNIQUE_VIOLATION = '23505';

/** Makes `%`, `_` and `\` literal inside a LIKE pattern. */
export function escapeLikePattern(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}

function isUpcConflict(error: unknown): boolean {
  const { code, constraint } = (error ?? {}) as {
    code?: unknown;
    constraint?: unknown;
  };
  return (
    code === POSTGRES_UNIQUE_VIOLATION && constraint === UPC_UNIQUE_CONSTRAINT
  );
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
  ) {}

  async list(query: ListProductsQuery): Promise<ProductPage> {
    const { page, pageSize } = query;
    const [rows, total] = await this.buildListQuery(query)
      .orderBy('p.updatedDate', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { items: rows.map(toProductView), total, page, pageSize };
  }

  async get(id: number): Promise<ProductView> {
    return toProductView(await this.findOrFail(id));
  }

  async create(
    input: ProductInputDto,
    user: AuthenticatedUser,
  ): Promise<ProductView> {
    await this.assertClassification(input);
    const now = currentSecond();

    let id: number;
    try {
      const result = await this.products.insert({
        sourceId: null,
        upcCode: input.upcCode,
        upcDescription: input.upcDescription,
        subcategoryCode: input.subCategoryCode,
        dateAdded: now,
        updatedDate: now,
        addedBy: user.email,
        modifiedBy: user.email,
      });
      id = (result.identifiers[0] as { id: number }).id;
    } catch (error) {
      throw this.translateConflict(error, input.upcCode);
    }
    return this.get(id);
  }

  async update(
    id: number,
    input: ProductInputDto,
    user: AuthenticatedUser,
  ): Promise<ProductView> {
    await this.findOrFail(id);
    await this.assertClassification(input);

    try {
      // Only these columns: dateAdded, addedBy and sourceId never change.
      const result = await this.products.update(id, {
        upcCode: input.upcCode,
        upcDescription: input.upcDescription,
        subcategoryCode: input.subCategoryCode,
        updatedDate: currentSecond(),
        modifiedBy: user.email,
      });
      if (result.affected === 0) throw this.notFound(id);
    } catch (error) {
      throw this.translateConflict(error, input.upcCode);
    }
    return this.get(id);
  }

  async remove(id: number): Promise<void> {
    if (id > MAX_INTEGER) throw this.notFound(id);
    const result = await this.products.delete(id);
    if (!result.affected) throw this.notFound(id);
  }

  private buildListQuery(
    query: ListProductsQuery,
  ): SelectQueryBuilder<Product> {
    const qb = this.products
      .createQueryBuilder('p')
      .innerJoinAndSelect('p.subCategory', 's');

    if (query.q) {
      qb.andWhere(
        `(p.upcDescription ILIKE :pattern ESCAPE '\\' OR p.upcCode ILIKE :pattern ESCAPE '\\')`,
        { pattern: `%${escapeLikePattern(query.q)}%` },
      );
    }
    if (query.categoryCode) {
      qb.andWhere('s.categoryCode = :categoryCode', {
        categoryCode: query.categoryCode,
      });
    }
    if (query.subCategoryCode) {
      qb.andWhere('p.subcategoryCode = :subCategoryCode', {
        subCategoryCode: query.subCategoryCode,
      });
    }
    if (query.upcCode) {
      qb.andWhere('p.upcCode = :upcCode', { upcCode: query.upcCode });
    }
    return qb;
  }

  private async findOrFail(id: number): Promise<Product> {
    if (id > MAX_INTEGER) throw this.notFound(id);
    const product = await this.products.findOne({
      where: { id },
      relations: { subCategory: true },
    });
    if (!product) throw this.notFound(id);
    return product;
  }

  /** The subcategory must exist and belong to the category the client chose. */
  private async assertClassification(input: ProductInputDto): Promise<void> {
    const { manager } = this.products;
    const { categoryCode, subCategoryCode } = input;

    if (!(await manager.existsBy(Category, { code: categoryCode }))) {
      throw new BadRequestException(`La categoría ${categoryCode} no existe`);
    }
    const subCategory = await manager.findOne(SubCategory, {
      where: { code: subCategoryCode },
    });
    if (!subCategory) {
      throw new BadRequestException(
        `La subcategoría ${subCategoryCode} no existe`,
      );
    }
    if (subCategory.categoryCode !== categoryCode) {
      throw new BadRequestException(
        `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode}`,
      );
    }
  }

  /** The unique constraint decides: it is atomic, a prior lookup would not be. */
  private translateConflict(error: unknown, upcCode: string): unknown {
    return isUpcConflict(error)
      ? new ConflictException(`El código UPC ${upcCode} ya existe`)
      : error;
  }

  private notFound(id: number): NotFoundException {
    return new NotFoundException(`El producto ${id} no existe`);
  }
}
