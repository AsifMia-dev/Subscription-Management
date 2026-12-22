import { Test } from '@nestjs/testing';
import {
  OrderStatus,
  OrderType,
  SubscriptionOrder,
} from './entities/subscription-order.entity';
import { OrdersRepository } from './orders.repository';
import { OrdersService } from './orders.service';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function buildOrder(
  overrides: Partial<SubscriptionOrder> = {},
): SubscriptionOrder {
  return {
    id: 'order-1',
    userId: 'user-1',
    subscriptionId: null,
    planId: 'plan-1',
    type: OrderType.NEW,
    amount: 45000,
    currency: 'BDT',
    periodStart: null,
    periodEnd: null,
    status: OrderStatus.PENDING,
    expiresAt: new Date('2026-01-01T00:30:00.000Z'),
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

describe('OrdersService', () => {
  let service: OrdersService;
  let repository: {
    createPending: jest.Mock;
    findPendingNew: jest.Mock;
    expirePastDue: jest.Mock;
    markFailed: jest.Mock;
  };

  beforeEach(async () => {
    repository = {
      createPending: jest.fn(),
      findPendingNew: jest.fn(),
      expirePastDue: jest.fn(),
      markFailed: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: OrdersRepository, useValue: repository },
      ],
    }).compile();

    service = module.get(OrdersService);
  });

  it('creates a NEW order with the given period', async () => {
    const input = {
      userId: 'user-1',
      planId: 'plan-1',
      amount: 45000,
      currency: 'BDT',
      expiresAt: new Date('2026-01-01T00:30:00.000Z'),
    };
    repository.createPending.mockResolvedValue(buildOrder());

    await service.createPendingNew(input);

    expect(repository.createPending).toHaveBeenCalledWith(input, undefined);
  });

  it('expires pending orders using the current time', async () => {
    const before = Date.now();

    await service.expirePastDue('user-1');

    const [, now] = repository.expirePastDue.mock.calls[0] as [string, Date];
    expect(now.getTime()).toBeGreaterThanOrEqual(before);
    expect(repository.expirePastDue.mock.calls[0][0]).toBe('user-1');
  });

  it('looks up the pending NEW order of a user', async () => {
    repository.findPendingNew.mockResolvedValue(buildOrder());

    const order = await service.findPendingNew('user-1');

    expect(repository.findPendingNew).toHaveBeenCalledWith('user-1', undefined);
    expect(order?.id).toBe('order-1');
  });

  it('marks an order failed by id', async () => {
    await service.markFailed('order-1');

    expect(repository.markFailed).toHaveBeenCalledWith('order-1', undefined);
  });
});
