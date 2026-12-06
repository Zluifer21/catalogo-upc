import { Module } from '@nestjs/common';
import { SeedUsersService } from '../users/seed-users.service';
import { ImportService } from './import.service';

@Module({
  providers: [ImportService, SeedUsersService],
  exports: [ImportService],
})
export class ImportModule {}
