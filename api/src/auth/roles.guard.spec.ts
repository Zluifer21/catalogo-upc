import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from '../users/user.entity';
import { Roles } from './decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

class OpenController {
  read() {
    return 'read';
  }

  @Roles('admin')
  write() {
    return 'write';
  }
}

@Roles('admin', 'manager')
class ShieldedController {
  read() {
    return 'read';
  }

  @Roles('admin')
  write() {
    return 'write';
  }
}

function contextFor(
  controller: new () => object,
  method: string,
  role?: UserRole,
): ExecutionContext {
  const handler = (controller.prototype as Record<string, () => string>)[
    method
  ];
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({
      getRequest: () => ({ user: role ? { role } : undefined }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  it('lets any session through a route without @Roles', () => {
    expect(
      guard.canActivate(contextFor(OpenController, 'read', 'manager')),
    ).toBe(true);
  });

  it('lets the required role through', () => {
    expect(
      guard.canActivate(contextFor(OpenController, 'write', 'admin')),
    ).toBe(true);
  });

  it('refuses another role with 403', () => {
    expect(() =>
      guard.canActivate(contextFor(OpenController, 'write', 'manager')),
    ).toThrow(ForbiddenException);
  });

  it('uses the roles of the class when the method has none', () => {
    expect(
      guard.canActivate(contextFor(ShieldedController, 'read', 'manager')),
    ).toBe(true);
  });

  it('lets a method narrow what the class allows', () => {
    expect(() =>
      guard.canActivate(contextFor(ShieldedController, 'write', 'manager')),
    ).toThrow(ForbiddenException);
    expect(
      guard.canActivate(contextFor(ShieldedController, 'write', 'admin')),
    ).toBe(true);
  });

  it('refuses a restricted route when there is no user', () => {
    expect(() =>
      guard.canActivate(contextFor(OpenController, 'write')),
    ).toThrow(ForbiddenException);
  });
});
