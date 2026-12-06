import { Module } from '@nestjs/common';
import { CoreModule } from './core.module';
import { ImportModule } from './import/import.module';

/** What `npm run seed` needs: no HTTP and no authentication settings. */
@Module({ imports: [CoreModule, ImportModule] })
export class SeedModule {}
