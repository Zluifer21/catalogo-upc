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
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ApiChangesData, ApiErrors, ApiSession } from '../docs/decorators';
import { ProductDto, ProductPageDto } from '../docs/models';
import { API_TAGS } from '../docs/setup-docs';
import { ListProductsQuery } from './dto/list-products.query';
import { ProductInputDto } from './dto/product-input.dto';
import { ParseProductIdPipe } from './parse-product-id.pipe';
import { ProductsService } from './products.service';

const ID_PARAM = {
  name: 'id',
  type: Number,
  example: 19,
  description: 'Id del producto en el sistema.',
} as const;
const ADMIN_ONLY = ' Requiere el rol `admin`.';

/**
 * Reading needs a session; writing needs the admin role. The guards run
 * before validation, so a manager gets 403 whatever the body says.
 */
@ApiTags(API_TAGS.products)
@ApiSession()
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @ApiOperation({
    summary: 'Listar productos',
    description:
      'Paginado, del modificado más recientemente al más antiguo. Los filtros se combinan con Y; ' +
      '`q` busca en la descripción y en el UPC. Disponible para `admin` y `manager`.',
  })
  @ApiOkResponse({ type: ProductPageDto })
  @ApiErrors(400)
  @Get()
  list(@Query() query: ListProductsQuery) {
    return this.products.list(query);
  }

  @ApiOperation({
    summary: 'Ver un producto',
    description: 'Disponible para `admin` y `manager`.',
  })
  @ApiParam(ID_PARAM)
  @ApiOkResponse({ type: ProductDto })
  @ApiErrors(400, 404)
  @Get(':id')
  get(@Param('id', ParseProductIdPipe) id: number) {
    return this.products.get(id);
  }

  @ApiOperation({
    summary: 'Crear un producto',
    description:
      'El servidor fija las fechas y el autor (el correo de la sesión); no se envían. ' +
      'La subcategoría debe pertenecer a la categoría.' +
      ADMIN_ONLY,
  })
  @ApiCreatedResponse({ type: ProductDto })
  @ApiChangesData()
  @ApiErrors(400, 403, 409)
  @Roles('admin')
  @Post()
  create(
    @Body() body: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.products.create(body, user);
  }

  @ApiOperation({
    summary: 'Editar un producto',
    description:
      'Reemplaza los cuatro campos editables; conserva la fecha de alta y el autor del alta, y ' +
      'actualiza la fecha y el autor de la modificación.' +
      ADMIN_ONLY,
  })
  @ApiParam(ID_PARAM)
  @ApiOkResponse({ type: ProductDto })
  @ApiChangesData()
  @ApiErrors(400, 403, 404, 409)
  @Roles('admin')
  @Put(':id')
  update(
    @Param('id', ParseProductIdPipe) id: number,
    @Body() body: ProductInputDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.products.update(id, body, user);
  }

  @ApiOperation({
    summary: 'Eliminar un producto',
    description: 'Borrado definitivo.' + ADMIN_ONLY,
  })
  @ApiParam(ID_PARAM)
  @ApiNoContentResponse({ description: 'Producto eliminado.' })
  @ApiChangesData()
  @ApiErrors(400, 403, 404)
  @Roles('admin')
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseProductIdPipe) id: number): Promise<void> {
    await this.products.remove(id);
  }
}
