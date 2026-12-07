import { ConfigService } from '@nestjs/config';
import { buildJwtOptions } from './jwt.config';

function createConfig(
  values: Record<string, string | undefined>,
): ConfigService {
  return {
    getOrThrow: jest.fn((key: string) => {
      const value = values[key];

      if (value === undefined) {
        throw new Error(`${key} is not defined`);
      }

      return value;
    }),
  } as unknown as ConfigService;
}

describe('buildJwtOptions', () => {
  it('uses the configured secret and expiry with consistent HS256 options', () => {
    const options = buildJwtOptions(
      createConfig({
        JWT_SECRET: 'secret',
        JWT_EXPIRES_IN: '1d',
      }),
    );

    expect(options.secret).toBe('secret');
    expect(options.signOptions).toMatchObject({
      algorithm: 'HS256',
      expiresIn: '1d',
    });
    expect(options.verifyOptions).toEqual({ algorithms: ['HS256'] });
  });

  it('rejects a missing secret', () => {
    expect(() =>
      buildJwtOptions(createConfig({ JWT_EXPIRES_IN: '1d' })),
    ).toThrow('JWT_SECRET is not defined');
  });

  it('rejects an empty secret', () => {
    expect(() =>
      buildJwtOptions(
        createConfig({ JWT_SECRET: '   ', JWT_EXPIRES_IN: '1d' }),
      ),
    ).toThrow('JWT_SECRET must not be empty');
  });

  it('rejects a missing expiry', () => {
    expect(() =>
      buildJwtOptions(createConfig({ JWT_SECRET: 'secret' })),
    ).toThrow('JWT_EXPIRES_IN is not defined');
  });
});
