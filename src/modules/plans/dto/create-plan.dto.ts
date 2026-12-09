import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';
import { BillingCycle, PlanName } from '../entities/plan.entity';

export class CreatePlanDto {
  @ApiProperty({ enum: PlanName, example: PlanName.BASIC })
  @IsEnum(PlanName)
  name: PlanName;

  @ApiProperty({ enum: BillingCycle, example: BillingCycle.MONTHLY })
  @IsEnum(BillingCycle)
  billingCycle: BillingCycle;

  @ApiProperty({
    example: 49900,
    description: 'Price in the smallest currency unit (paisa for BDT)',
  })
  @IsInt()
  @Min(0)
  price: number;

  @ApiPropertyOptional({
    example: 'BDT',
    default: 'BDT',
    description: 'ISO 4217 currency code; defaults to DEFAULT_CURRENCY',
  })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @ApiPropertyOptional({
    example: { maxProducts: 50 },
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  features?: Record<string, unknown>;
}
