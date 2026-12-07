import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { MaxByteLength } from '../../../common/validators/max-byte-length.validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  @MaxLength(255)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email: string;

  @ApiProperty({
    minLength: 8,
    description: 'Maximum 72 UTF-8 bytes',
  })
  @IsString()
  @MinLength(8)
  @MaxByteLength(72)
  password: string;
}
