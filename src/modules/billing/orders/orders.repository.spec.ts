import { EntityManager, Repository } from 'typeorm';
import {
  OrderStatus,
  SubscriptionOrder,
} from './entities/subscription-order.entity';
import { OrdersRepository } from './orders.repository';

describe('OrdersRepository', () => {
  let repository: { update: jest.Mock; findOne: jest.Mock };
  let ordersRepository: OrdersRepository;

  beforeEach(() => {
    repository = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      findOne: jest.fn(),
    };
    ordersRepository = new OrdersRepository(
      repository as unknown as Repository<SubscriptionOrder>,
    );
  });

  it('expires the user past-due pending orders', async () => {
    const now = new Date('2026-01-01T00:30:00.000Z');

    await ordersRepository.expirePastDue('user-1', now);

    const [criteria, changes] = repository.update.mock.calls[0] as [
      {
        userId: string;
        status: OrderStatus;
        expiresAt: { type: string; value: Date };
      },
      { status: OrderStatus },
    ];

    expect(criteria.userId).toBe('user-1');
    expect(criteria.status).toBe(OrderStatus.PENDING);
    expect(criteria.expiresAt.type).toBe('lessThanOrEqual');
    expect(criteria.expiresAt.value).toEqual(now);
    expect(changes).toEqual({ status: OrderStatus.EXPIRED });
  });

  it('uses the transaction manager repository when provided', async () => {
    const now = new Date('2026-01-01T00:30:00.000Z');
    const managerRepository = {
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const manager = {
      getRepository: jest.fn().mockReturnValue(managerRepository),
    } as unknown as EntityManager;

    await ordersRepository.expirePastDue('user-1', now, manager);

    expect(manager.getRepository).toHaveBeenCalledWith(SubscriptionOrder);
    expect(managerRepository.update).toHaveBeenCalledTimes(1);
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('returns the pending order when one exists', async () => {
    const order = { id: 'order-1', userId: 'user-1' } as SubscriptionOrder;
    repository.findOne.mockResolvedValue(order);

    const result = await ordersRepository.findPendingNew('user-1');

    expect(result).toBe(order);
    expect(repository.findOne).toHaveBeenCalledTimes(1);
  });

  it('returns null when there is no pending order', async () => {
    repository.findOne.mockResolvedValue(null);

    const result = await ordersRepository.findPendingNew('user-1');

    expect(result).toBeNull();
  });
});
