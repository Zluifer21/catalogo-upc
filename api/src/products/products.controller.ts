import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ListProductsQuery } from './dto/list-products.query';
import { ProductInputDto } from './dto/product-input.dto';
import { ParseProductIdPipe } from './parse-product-id.pipe';
import { ProductsService } from './products.service';

/**
 * Reading needs a session; writing needs the admin role. The guards run
 * before validation, so a manager gets 403 whatever the body says.
 */
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Query() query: ListProductsQuery) {
    return this.products.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseProductIdPipe) id: number) {
    return this.products.get(id);
  }

  @Roles('admin')
  @Post()
  create(
    @Body() body: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.products.create(body, user);
  }

  @Roles('admin')
  @Put(':id')
  update(
    @Param('id', ParseProductIdPipe) id: number,
    @Body() body: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.products.update(id, body, user);
  }

  @Roles('admin')
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseProductIdPipe) id: number): Promise<void> {
    await this.products.remove(id);
  }
}
