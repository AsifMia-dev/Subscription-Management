import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QueryFailedError } from 'typeorm';
import type { CreatePlanDto } from './dto/create-plan.dto';
import type { PlanResponseDto } from './dto/plan-response.dto';
import type { UpdatePlanDto } from './dto/update-plan.dto';
import type { Plan } from './entities/plan.entity';
import { PlansRepository } from './plans.repository';

const FALLBACK_CURRENCY = 'BDT';

@Injectable()
export class PlansService {
  constructor(
    private readonly plansRepository: PlansRepository,
    private readonly configService: ConfigService,
  ) {}

  async listActive(): Promise<PlanResponseDto[]> {
    const plans = await this.plansRepository.findActive();
    return plans.map((plan) => this.toPlanResponse(plan));
  }

  findById(planId: string): Promise<Plan | null> {
    return this.plansRepository.findById(planId);
  }

  async create(dto: CreatePlanDto): Promise<PlanResponseDto> {
    try {
      const plan = await this.plansRepository.create({
        name: dto.name,
        billingCycle: dto.billingCycle,
        price: dto.price,
        currency: dto.currency ?? this.defaultCurrency(),
        features: dto.features ?? {},
      });

      return this.toPlanResponse(plan);
    } catch (error) {
      this.throwIfDuplicate(error);
      throw error;
    }
  }

  async update(planId: string, dto: UpdatePlanDto): Promise<PlanResponseDto> {
    const changes = this.pickDefined(dto);

    if (Object.keys(changes).length === 0) {
      throw new BadRequestException('At least one field must be provided');
    }

    const plan = await this.plansRepository.findById(planId);

    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    try {
      const updated = await this.plansRepository.update(plan, changes);
      return this.toPlanResponse(updated);
    } catch (error) {
      this.throwIfDuplicate(error);
      throw error;
    }
  }

  private pickDefined(dto: UpdatePlanDto): Partial<Plan> {
    const entries = Object.entries(dto).filter(
      ([, value]) => value !== undefined && value !== null,
    );

    return Object.fromEntries(entries) as Partial<Plan>;
  }

  private defaultCurrency(): string {
    const configured = this.configService.get<string>('DEFAULT_CURRENCY');
    return configured?.trim() || FALLBACK_CURRENCY;
  }

  private throwIfDuplicate(error: unknown): void {
    if (
      error instanceof QueryFailedError &&
      (error.driverError as { code?: string }).code === '23505'
    ) {
      throw new ConflictException(
        'A plan with this name and billing cycle already exists',
      );
    }
  }

  private toPlanResponse(plan: Plan): PlanResponseDto {
    return {
      id: plan.id,
      name: plan.name,
      billingCycle: plan.billingCycle,
      price: plan.price,
      currency: plan.currency,
      features: plan.features,
      isActive: plan.isActive,
      createdAt: plan.createdAt,
      updatedAt: plan.updatedAt,
    };
  }
}
