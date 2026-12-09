import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BillingCycle, PlanName } from '../entities/plan.entity';
import { CreatePlanDto } from './create-plan.dto';
import { UpdatePlanDto } from './update-plan.dto';

async function errorsFor<T extends object>(type: new () => T, plain: object) {
  return validate(plainToInstance(type, plain));
}

describe('CreatePlanDto', () => {
  it('accepts a minimal plan and leaves currency/features optional', async () => {
    const errors = await errorsFor(CreatePlanDto, {
      name: PlanName.BASIC,
      billingCycle: BillingCycle.MONTHLY,
      price: 0,
    });

    expect(errors).toHaveLength(0);
  });

  it('accepts a full plan', async () => {
    const errors = await errorsFor(CreatePlanDto, {
      name: PlanName.PREMIUM,
      billingCycle: BillingCycle.YEARLY,
      price: 499900,
      currency: 'BDT',
      features: { maxProducts: 500, support: true },
    });

    expect(errors).toHaveLength(0);
  });

  it.each<[string, Record<string, unknown>]>([
    ['unknown plan name', { name: 'GOLD' }],
    ['unknown billing cycle', { billingCycle: 'WEEKLY' }],
    ['negative price', { price: -1 }],
    ['fractional price', { price: 10.5 }],
    ['lowercase currency', { currency: 'bdt' }],
    ['non-object features', { features: ['maxProducts'] }],
  ])('rejects %s', async (_label, override) => {
    const errors = await errorsFor(CreatePlanDto, {
      name: PlanName.BASIC,
      billingCycle: BillingCycle.MONTHLY,
      price: 100,
      ...override,
    });

    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('UpdatePlanDto', () => {
  it('accepts a partial update with isActive', async () => {
    const errors = await errorsFor(UpdatePlanDto, { isActive: false });

    expect(errors).toHaveLength(0);
  });

  it('rejects a non-boolean isActive', async () => {
    const errors = await errorsFor(UpdatePlanDto, { isActive: 'no' });

    expect(errors.some((error) => error.property === 'isActive')).toBe(true);
  });
});
