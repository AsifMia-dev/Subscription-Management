import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateSubscriptionDto {
  @ApiProperty({
    example: '96f5848b-3b80-4a65-95dc-8bb76716a52e',
    description: 'Plan to subscribe to',
  })
  @IsUUID()
  planId: string;
}
