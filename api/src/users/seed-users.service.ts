import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { EntityManager, In } from 'typeorm';
import { readSeedUsers, type SeedUser } from '../config/seed-users-env';
import { User } from './user.entity';

/** bcrypt work factor: strong enough and still quick for a local seed. */
const BCRYPT_COST = 10;

/** Creates the initial users; existing ones are neither duplicated nor modified. */
@Injectable()
export class SeedUsersService {
  constructor(private readonly config: ConfigService) {}

  /** Fails fast, before any database work, when the configuration is incomplete. */
  readConfiguredUsers(): SeedUser[] {
    return readSeedUsers((key) => this.config.get<string>(key));
  }

  /** Returns how many users were created. Passwords are stored only as hashes. */
  async seed(
    manager: EntityManager,
    users: readonly SeedUser[],
  ): Promise<number> {
    const existing = await manager.find(User, {
      select: { email: true },
      where: { email: In(users.map((user) => user.email)) },
    });
    const existingEmails = new Set(existing.map((user) => user.email));
    const missing = users.filter((user) => !existingEmails.has(user.email));
    if (missing.length === 0) return 0;

    const rows = await Promise.all(
      missing.map(async ({ email, password, role }) => ({
        email,
        role,
        passwordHash: await hash(password, BCRYPT_COST),
        isActive: true,
      })),
    );

    const result = await manager
      .createQueryBuilder()
      .insert()
      .into(User)
      .values(rows)
      .orIgnore()
      .returning(['id'])
      .execute();
    return (result.raw as unknown[]).length;
  }
}
