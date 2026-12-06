import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '../../users/user.entity';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route to the given roles. A route without it only requires a
 * session; a route marked @Public() is never checked.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
