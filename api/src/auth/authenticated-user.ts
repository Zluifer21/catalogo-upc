import type { Request } from 'express';
import type { UserRole } from '../users/user.entity';

/** The user behind the current request, as stored in the database. */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
