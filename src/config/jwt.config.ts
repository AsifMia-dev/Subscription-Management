import { ConfigService } from '@nestjs/config';
import type { JwtModuleOptions, JwtSignOptions } from '@nestjs/jwt';

export function buildJwtOptions(
  configService: ConfigService,
): JwtModuleOptions {
  const secret = configService.getOrThrow<string>('JWT_SECRET').trim();
  const expiresIn = configService.getOrThrow<string>('JWT_EXPIRES_IN').trim();

  if (!secret) {
    throw new Error('JWT_SECRET must not be empty');
  }

  if (!expiresIn) {
    throw new Error('JWT_EXPIRES_IN must not be empty');
  }

  return {
    secret,
    signOptions: {
      algorithm: 'HS256',
      expiresIn: expiresIn as JwtSignOptions['expiresIn'],
    },
    verifyOptions: {
      algorithms: ['HS256'],
    },
  };
}
