import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RegisterDto } from './register.dto';

describe('RegisterDto', () => {
  it('normalizes the email and accepts exactly 72 UTF-8 password bytes', async () => {
    const dto = plainToInstance(RegisterDto, {
      email: ' User@Example.com ',
      password: 'é'.repeat(36),
    });

    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
    expect(dto.email).toBe('user@example.com');
  });

  it('rejects a password longer than 72 UTF-8 bytes', async () => {
    const dto = plainToInstance(RegisterDto, {
      email: 'user@example.com',
      password: 'é'.repeat(37),
    });

    const errors = await validate(dto);

    expect(errors.some((error) => error.property === 'password')).toBe(true);
  });
});
