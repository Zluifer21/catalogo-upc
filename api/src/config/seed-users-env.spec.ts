import { readSeedUsers } from './seed-users-env';

const ENV: Record<string, string> = {
  SEED_ADMIN_EMAIL: 'admin@prueba.local',
  SEED_ADMIN_PASSWORD: 'secreto-admin',
  SEED_MANAGER_EMAIL: 'manager@prueba.local',
  SEED_MANAGER_PASSWORD: 'secreto-manager',
};

describe('readSeedUsers', () => {
  it('reads the admin and the manager', () => {
    expect(readSeedUsers((key) => ENV[key])).toEqual([
      { email: 'admin@prueba.local', password: 'secreto-admin', role: 'admin' },
      {
        email: 'manager@prueba.local',
        password: 'secreto-manager',
        role: 'manager',
      },
    ]);
  });

  it('stores emails trimmed and in lower case, as login looks them up', () => {
    const mixed: Record<string, string> = {
      ...ENV,
      SEED_ADMIN_EMAIL: '  Admin@Prueba.LOCAL ',
    };
    const [admin] = readSeedUsers((key) => mixed[key]);
    expect(admin.email).toBe('admin@prueba.local');
  });

  it('lists every missing variable', () => {
    const partial = { SEED_ADMIN_EMAIL: ENV.SEED_ADMIN_EMAIL };
    expect(() =>
      readSeedUsers((key) => (partial as Record<string, string>)[key]),
    ).toThrow('SEED_ADMIN_PASSWORD, SEED_MANAGER_EMAIL, SEED_MANAGER_PASSWORD');
  });

  it('treats an empty password as missing', () => {
    expect(() =>
      readSeedUsers((key) => (key === 'SEED_MANAGER_PASSWORD' ? '' : ENV[key])),
    ).toThrow('SEED_MANAGER_PASSWORD');
  });
});
