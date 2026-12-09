import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BillingCycle, Plan, PlanName } from './entities/plan.entity';

export interface CreatePlanInput {
  name: PlanName;
  billingCycle: BillingCycle;
  price: number;
  currency: string;
  features: Record<string, unknown>;
}

@Injectable()
export class PlansRepository {
  constructor(
    @InjectRepository(Plan)
    private readonly repository: Repository<Plan>,
  ) {}

  findActive(): Promise<Plan[]> {
    return this.repository.find({
      where: { isActive: true },
      order: { price: 'ASC', name: 'ASC' },
    });
  }

  findById(id: string): Promise<Plan | null> {
    return this.repository.findOne({ where: { id } });
  }

  create(input: CreatePlanInput): Promise<Plan> {
    return this.repository.save(this.repository.create(input));
  }

  update(plan: Plan, changes: Partial<Plan>): Promise<Plan> {
    Object.assign(plan, changes);
    return this.repository.save(plan);
  }
}
