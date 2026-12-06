import { hashSync } from 'bcryptjs';
import type { Repository } from 'typeorm';
import type { User } from '../users/user.entity';
import { CredentialsService } from './credentials.service';

function userWith(overrides: Partial<User> = {}): User {
  return {
    id: 'user-1',
    email: 'admin@prueba.local',
    passwordHash: hashSync('Admin123!', 4),
    role: 'admin',
    isActive: true,
    ...overrides,
  };
}

function serviceWith(user: User | null) {
  const findOne = jest.fn().mockResolvedValue(user);
  const service = new CredentialsService({
    findOne,
  } as unknown as Repository<User>);
  return { service, findOne };
}

describe('CredentialsService', () => {
  it('accepts the right password', async () => {
    const { service } = serviceWith(userWith());
    const user = await service.verify('admin@prueba.local', 'Admin123!');
    expect(user?.id).toBe('user-1');
  });

  it('rejects a wrong password', async () => {
    const { service } = serviceWith(userWith());
    expect(await service.verify('admin@prueba.local', 'otra')).toBeNull();
  });

  it('rejects an email that does not exist', async () => {
    const { service } = serviceWith(null);
    expect(await service.verify('nadie@prueba.local', 'Admin123!')).toBeNull();
  });

  it('rejects an inactive user even with the right password', async () => {
    const { service } = serviceWith(userWith({ isActive: false }));
    expect(await service.verify('admin@prueba.local', 'Admin123!')).toBeNull();
  });

  it('looks the email up trimmed and in lower case', async () => {
    const { service, findOne } = serviceWith(userWith());
    await service.verify('  Admin@Prueba.LOCAL ', 'Admin123!');
    expect(findOne).toHaveBeenCalledWith({
      where: { email: 'admin@prueba.local' },
    });
  });

  it('still compares a hash when the user does not exist', async () => {
    const bcrypt = jest.requireActual<typeof import('bcryptjs')>('bcryptjs');
    const spy = jest.spyOn(bcrypt, 'compare');
    const { service } = serviceWith(null);
    await service.verify('nadie@prueba.local', 'x');
    expect(spy).toHaveBeenCalledWith(
      'x',
      expect.stringMatching(/^\$2[aby]\$10\$/),
    );
    spy.mockRestore();
  });
});
