import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hashSync } from 'bcryptjs';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';

const BCRYPT_COST = 10;
let decoyHash: string | undefined;

/**
 * Hash compared against when the user does not exist, so that answering takes
 * about as long as for a real user and does not reveal which emails exist.
 */
function getDecoyHash(): string {
  decoyHash ??= hashSync('contraseña-señuelo', BCRYPT_COST);
  return decoyHash;
}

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
    const matches = await compare(
      password,
      user?.passwordHash ?? getDecoyHash(),
    );
    return user && user.isActive && matches ? user : null;
  }
}
