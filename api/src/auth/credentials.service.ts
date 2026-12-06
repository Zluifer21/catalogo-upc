import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hashSync } from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';

const BCRYPT_COST = 10;

/**
 * Hash compared against when the user does not exist, so that answering takes
 * about as long as for a real user and does not reveal which emails exist.
 * Computed once at load, so no request pays for it.
 */
const DECOY_HASH = hashSync('contraseña-señuelo', BCRYPT_COST);

/** Checks login credentials. Every failure looks the same to the caller. */
@Injectable()
export class CredentialsService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** Returns the user when the credentials are valid and the user is active. */
  async verify(email: string, password: string): Promise<User | null> {
    const user = await this.users.findOne({
      where: { email: email.trim().toLowerCase() },
    });
    const matches = await compare(password, user?.passwordHash ?? DECOY_HASH);
    return user && user.isActive && matches ? user : null;
  }
}
