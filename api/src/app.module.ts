import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { CoreModule } from './core.module';
import { ImportModule } from './import/import.module';

@Module({ imports: [CoreModule, AuthModule, ImportModule] })
export class AppModule {}
