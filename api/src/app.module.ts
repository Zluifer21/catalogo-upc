import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { CoreModule } from './core.module';
import { ImportModule } from './import/import.module';
import { ProductsModule } from './products/products.module';

@Module({
  imports: [
    CoreModule,
    AuthModule,
    CategoriesModule,
    ProductsModule,
    ImportModule,
  ],
})
export class AppModule {}
