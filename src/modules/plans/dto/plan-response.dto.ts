import { ApiProperty } from '@nestjs/swagger';
import { BillingCycle, PlanName } from '../entities/plan.entity';

export class PlanResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: PlanName })
  name: PlanName;

  @ApiProperty({ enum: BillingCycle })
  billingCycle: BillingCycle;

  @ApiProperty({ example: 49900 })
  price: number;

  @ApiProperty({ example: 'BDT' })
  currency: string;

  @ApiProperty({ type: 'object', additionalProperties: true })
  features: Record<string, unknown>;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
