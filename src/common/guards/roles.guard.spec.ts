import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../enums/user-role.enum';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';
import { RolesGuard } from './roles.guard';

function createContext(
  request: Partial<AuthenticatedRequest>,
): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('allows authenticated routes without role metadata', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    expect(
      guard.canActivate(
        createContext({ user: { sub: 'user-id', role: UserRole.USER } }),
      ),
    ).toBe(true);
  });

  it('allows a matching role', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

    expect(
      guard.canActivate(
        createContext({ user: { sub: 'user-id', role: UserRole.ADMIN } }),
      ),
    ).toBe(true);
  });

  it('rejects a non-matching role', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.ADMIN]);

    expect(() =>
      guard.canActivate(
        createContext({ user: { sub: 'user-id', role: UserRole.USER } }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects a request without an authenticated user', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.USER]);

    expect(() => guard.canActivate(createContext({}))).toThrow(
      ForbiddenException,
    );
  });
});
