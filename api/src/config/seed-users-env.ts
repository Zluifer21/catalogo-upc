import type { UserRole } from '../users/user.entity';

export interface SeedUser {
  email: string;
  password: string;
  role: UserRole;
}

const SEED_USER_KEYS: readonly {
  role: UserRole;
  emailKey: string;
  passwordKey: string;
}[] = [
  {
    role: 'admin',
    emailKey: 'SEED_ADMIN_EMAIL',
    passwordKey: 'SEED_ADMIN_PASSWORD',
  },
  {
    role: 'manager',
    emailKey: 'SEED_MANAGER_EMAIL',
    passwordKey: 'SEED_MANAGER_PASSWORD',
  },
];

/** Reads the initial users from configuration and reports every missing key. */
export function readSeedUsers(
  get: (key: string) => string | undefined,
): SeedUser[] {
  const missing: string[] = [];
  const users: SeedUser[] = [];

  for (const { role, emailKey, passwordKey } of SEED_USER_KEYS) {
    // Login looks emails up trimmed and in lower case, so they are stored that way.
    const email = get(emailKey)?.trim().toLowerCase();
    const password = get(passwordKey);
    if (!email) missing.push(emailKey);
    if (!password) missing.push(passwordKey);
    if (email && password) users.push({ email, password, role });
  }

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno en .env para crear los usuarios iniciales: ${missing.join(', ')}`,
    );
  }
  return users;
}
