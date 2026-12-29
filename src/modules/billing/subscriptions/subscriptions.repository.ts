import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  In,
  LessThanOrEqual,
  MoreThan,
  Repository,
} from 'typeorm';
import { UserSubscription } from './entities/user-subscription.entity';
import { SubscriptionStatus } from './subscription-status';

const LIVE_STATUSES = [SubscriptionStatus.ACTIVE, SubscriptionStatus.CANCELLED];

@Injectable()
export class SubscriptionsRepository {
  constructor(
    @InjectRepository(UserSubscription)
    private readonly repository: Repository<UserSubscription>,
  ) {}

  findLive(
    userId: string,
    planId: string,
    now: Date,
    manager?: EntityManager,
  ): Promise<UserSubscription | null> {
    return this.repositoryFor(manager).findOne({
      where: {
        userId,
        planId,
        status: In(LIVE_STATUSES),
        endDate: MoreThan(now),
      },
      order: { endDate: 'DESC' },
    });
  }

  expirePastDue(
    userId: string,
    now: Date,
    manager?: EntityManager,
  ): Promise<unknown> {
    return this.repositoryFor(manager).update(
      {
        userId,
        status: In(LIVE_STATUSES),
        endDate: LessThanOrEqual(now),
      },
      { status: SubscriptionStatus.EXPIRED },
    );
  }

  private repositoryFor(manager?: EntityManager): Repository<UserSubscription> {
    return manager ? manager.getRepository(UserSubscription) : this.repository;
  }
}
