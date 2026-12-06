import { Controller, Delete, Get, Module, Post } from '@nestjs/common';
import { Public } from '../../src/auth/decorators/public.decorator';

/**
 * Stand-ins for the product endpoints that arrive in HU-02: one protected
 * route per method and one public route. They carry no module-level guard,
 * so they only get what every route gets by default.
 */
@Controller('test')
class TestRoutesController {
  @Get('protected')
  readProtected() {
    return { ok: true };
  }

  @Post('protected')
  createProtected() {
    return { ok: true };
  }

  @Delete('protected')
  deleteProtected() {
    return { ok: true };
  }

  @Public()
  @Get('public')
  readPublic() {
    return { ok: true };
  }
}

@Module({ controllers: [TestRoutesController] })
export class TestRoutesModule {}
