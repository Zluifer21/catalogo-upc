import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { readDatabaseEnv } from './config/database-env';
import { ENV_FILE_PATH } from './config/env-file';
import { buildDataSourceOptions } from './database/data-source-options';
import { AuthModule } from './auth/auth.module';
import { ImportModule } from './import/import.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ENV_FILE_PATH }),
    TypeOrmModule.forRootAsync({
      // ConfigModule has already loaded .env into process.env at this point.
      useFactory: () => ({
        ...buildDataSourceOptions(readDatabaseEnv(process.env)),
        autoLoadEntities: true,
        retryAttempts: 2,
        retryDelay: 1000,
      }),
    }),
    AuthModule,
    ImportModule,
  ],
})
export class AppModule {}
