import { Repository } from 'typeorm';
import { UserSubscription } from './entities/user-subscription.entity';
import { SubscriptionsRepository } from './subscriptions.repository';

describe('SubscriptionsRepository', () => {
  let repository: { findOne: jest.Mock };
  let subscriptionsRepository: SubscriptionsRepository;

  beforeEach(() => {
    repository = { findOne: jest.fn().mockResolvedValue(null) };
    subscriptionsRepository = new SubscriptionsRepository(
      repository as unknown as Repository<UserSubscription>,
    );
  });

  it('looks up a live subscription for the requested plan only', async () => {
    const now = new Date('2026-01-01T00:00:00.000Z');

    await subscriptionsRepository.findLive('user-1', 'plan-1', now);

    const options = repository.findOne.mock.calls[0][0] as {
      where: {
        userId: string;
        planId: string;
        status: { type: string };
        endDate: { type: string; value: Date };
      };
      order: { endDate: string };
    };

    expect(options.where.userId).toBe('user-1');
    expect(options.where.planId).toBe('plan-1');
    expect(options.where.status.type).toBe('in');
    expect(options.where.endDate.type).toBe('moreThan');
    expect(options.where.endDate.value).toEqual(now);
    expect(options.order).toEqual({ endDate: 'DESC' });
  });
});
