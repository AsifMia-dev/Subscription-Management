import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { QueryFailedError } from 'typeorm';
import type { UpdatePlanDto } from './dto/update-plan.dto';
import { BillingCycle, Plan, PlanName } from './entities/plan.entity';
import { PlansRepository } from './plans.repository';
import { PlansService } from './plans.service';

const createdAt = new Date('2026-01-01T00:00:00.000Z');
const updatedAt = new Date('2026-01-01T00:00:00.000Z');

function buildPlan(overrides: Partial<Plan> = {}): Plan {
  return {
    id: 'plan-id',
    name: PlanName.BASIC,
    billingCycle: BillingCycle.MONTHLY,
    price: 49900,
    currency: 'BDT',
    features: { maxProducts: 50 },
    isActive: true,
    createdAt,
    updatedAt,
    ...overrides,
  };
}

function uniqueViolation(): QueryFailedError {
  return new QueryFailedError(
    'INSERT',
    [],
    Object.assign(new Error('duplicate key'), { code: '23505' }),
  );
}

describe('PlansService', () => {
  let service: PlansService;
  let repository: {
    findActive: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
    update: jest.Mock;
  };
  let configService: { get: jest.Mock };

  beforeEach(async () => {
    repository = {
      findActive: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };
    configService = { get: jest.fn().mockReturnValue('BDT') };

    const module = await Test.createTestingModule({
      providers: [
        PlansService,
        { provide: PlansRepository, useValue: repository },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get(PlansService);
  });

  describe('listActive', () => {
    it('returns active plans as response DTOs', async () => {
      repository.findActive.mockResolvedValue([buildPlan()]);

      const result = await service.listActive();

      expect(result).toEqual([
        {
          id: 'plan-id',
          name: PlanName.BASIC,
          billingCycle: BillingCycle.MONTHLY,
          price: 49900,
          currency: 'BDT',
          features: { maxProducts: 50 },
          isActive: true,
          createdAt,
          updatedAt,
        },
      ]);
    });
  });

  describe('create', () => {
    it('applies the default currency and empty features', async () => {
      repository.create.mockImplementation(
        async (input: {
          name: PlanName;
          billingCycle: BillingCycle;
          price: number;
          currency: string;
          features: Record<string, unknown>;
        }): Promise<Plan> => buildPlan(input),
      );

      await service.create({
        name: PlanName.BASIC,
        billingCycle: BillingCycle.MONTHLY,
        price: 49900,
      });

      expect(repository.create).toHaveBeenCalledWith({
        name: PlanName.BASIC,
        billingCycle: BillingCycle.MONTHLY,
        price: 49900,
        currency: 'BDT',
        features: {},
      });
    });

    it('keeps a provided currency', async () => {
      repository.create.mockResolvedValue(buildPlan({ currency: 'USD' }));

      await service.create({
        name: PlanName.BASIC,
        billingCycle: BillingCycle.MONTHLY,
        price: 100,
        currency: 'USD',
      });

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ currency: 'USD' }),
      );
    });

    it('maps a unique violation to a conflict', async () => {
      repository.create.mockRejectedValue(uniqueViolation());

      await expect(
        service.create({
          name: PlanName.BASIC,
          billingCycle: BillingCycle.MONTHLY,
          price: 49900,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rethrows unexpected errors', async () => {
      repository.create.mockRejectedValue(new Error('database down'));

      await expect(
        service.create({
          name: PlanName.BASIC,
          billingCycle: BillingCycle.MONTHLY,
          price: 49900,
        }),
      ).rejects.toThrow('database down');
    });
  });

  describe('update', () => {
    it('rejects an empty patch before touching the database', async () => {
      await expect(service.update('plan-id', {})).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.findById).not.toHaveBeenCalled();
    });

    it('ignores null and undefined fields', async () => {
      repository.findById.mockResolvedValue(buildPlan());
      repository.update.mockImplementation(
        async (plan: Plan, changes: Partial<Plan>): Promise<Plan> =>
          Object.assign(plan, changes),
      );

      await service.update('plan-id', {
        name: PlanName.PREMIUM,
        currency: null,
        price: undefined,
      } as unknown as UpdatePlanDto);

      expect(repository.update).toHaveBeenCalledWith(expect.any(Object), {
        name: PlanName.PREMIUM,
      });
    });

    it('throws not found for an unknown plan', async () => {
      repository.findById.mockResolvedValue(null);

      await expect(
        service.update('plan-id', { price: 100 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('maps a unique violation to a conflict', async () => {
      repository.findById.mockResolvedValue(buildPlan());
      repository.update.mockRejectedValue(uniqueViolation());

      await expect(
        service.update('plan-id', { name: PlanName.PREMIUM }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
