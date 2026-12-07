import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { UserRole } from '../../common/enums/user-role.enum';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-01-01T00:00:00.000Z');

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-id',
    email: 'user@example.com',
    passwordHash: 'hash',
    role: UserRole.USER,
    createdAt,
    updatedAt,
    ...overrides,
  };
}

describe('AuthService', () => {
  let service: AuthService;
  let usersService: {
    createUser: jest.Mock;
    findByEmailWithPassword: jest.Mock;
  };
  let jwtService: { signAsync: jest.Mock };

  beforeEach(async () => {
    usersService = {
      createUser: jest.fn(),
      findByEmailWithPassword: jest.fn(),
    };
    jwtService = { signAsync: jest.fn() };

    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  describe('register', () => {
    it('hashes the password and returns only public user fields', async () => {
      usersService.createUser.mockImplementation(
        async (input: { email: string; passwordHash: string }): Promise<User> =>
          buildUser({
            email: input.email,
            passwordHash: input.passwordHash,
          }),
      );

      const result = await service.register({
        email: 'user@example.com',
        password: 'password123',
      });

      expect(usersService.createUser).toHaveBeenCalledTimes(1);

      const [input] = usersService.createUser.mock.calls[0] as [
        { email: string; passwordHash: string },
      ];

      expect(input.email).toBe('user@example.com');
      expect(input.passwordHash).not.toBe('password123');
      expect(await bcrypt.compare('password123', input.passwordHash)).toBe(
        true,
      );
      expect(result).toEqual({
        id: 'user-id',
        email: 'user@example.com',
        role: UserRole.USER,
        createdAt,
        updatedAt,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('propagates duplicate-email conflicts', async () => {
      usersService.createUser.mockRejectedValue(
        new ConflictException('Email is already registered'),
      );

      await expect(
        service.register({
          email: 'user@example.com',
          password: 'password123',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login', () => {
    it('returns an access token for valid credentials', async () => {
      const passwordHash = await bcrypt.hash('password123', 4);
      usersService.findByEmailWithPassword.mockResolvedValue(
        buildUser({ passwordHash }),
      );
      jwtService.signAsync.mockResolvedValue('signed-token');

      const result = await service.login({
        email: 'user@example.com',
        password: 'password123',
      });

      expect(result).toEqual({ accessToken: 'signed-token' });
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: 'user-id',
        role: UserRole.USER,
      });
    });

    it('rejects an unknown email', async () => {
      usersService.findByEmailWithPassword.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'missing@example.com',
          password: 'password123',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects a wrong password', async () => {
      const passwordHash = await bcrypt.hash('password123', 4);
      usersService.findByEmailWithPassword.mockResolvedValue(
        buildUser({ passwordHash }),
      );

      await expect(
        service.login({
          email: 'user@example.com',
          password: 'wrong-password',
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });
  });
});
