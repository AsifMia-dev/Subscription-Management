import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { MaxByteLength } from '../../../common/validators/max-byte-length.validator';

export class LoginDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email: string;

  @ApiProperty({ description: 'Maximum 72 UTF-8 bytes' })
  @IsString()
  @IsNotEmpty()
  @MaxByteLength(72)
  password: string;
}
