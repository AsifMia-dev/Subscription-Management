import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { UserSubscription } from './entities/user-subscription.entity';
import { SubscriptionsRepository } from './subscriptions.repository';

@Injectable()
export class SubscriptionsService {
  constructor(
    private readonly subscriptionsRepository: SubscriptionsRepository,
  ) {}

  findLive(
    userId: string,
    planId: string,
    manager?: EntityManager,
  ): Promise<UserSubscription | null> {
    return this.subscriptionsRepository.findLive(
      userId,
      planId,
      new Date(),
      manager,
    );
  }

  expirePastDue(userId: string, manager?: EntityManager): Promise<unknown> {
    return this.subscriptionsRepository.expirePastDue(
      userId,
      new Date(),
      manager,
    );
  }
}
