import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  LessThanOrEqual,
  Repository,
  UpdateResult,
} from 'typeorm';
import {
  OrderStatus,
  OrderType,
  SubscriptionOrder,
} from './entities/subscription-order.entity';

export interface CreateOrderRecord {
  userId: string;
  planId: string;
  amount: number;
  currency: string;
  expiresAt: Date;
}

@Injectable()
export class OrdersRepository {
  constructor(
    @InjectRepository(SubscriptionOrder)
    private readonly repository: Repository<SubscriptionOrder>,
  ) {}

  createPending(
    input: CreateOrderRecord,
    manager?: EntityManager,
  ): Promise<SubscriptionOrder> {
    const repository = this.repositoryFor(manager);

    return repository.save(
      repository.create({
        ...input,
        subscriptionId: null,
        type: OrderType.NEW,
        periodStart: null,
        periodEnd: null,
        status: OrderStatus.PENDING,
      }),
    );
  }

  findPendingNew(
    userId: string,
    manager?: EntityManager,
  ): Promise<SubscriptionOrder | null> {
    return this.repositoryFor(manager).findOne({
      where: { userId, type: OrderType.NEW, status: OrderStatus.PENDING },
      order: { createdAt: 'DESC' },
    });
  }

  expirePastDue(
    userId: string,
    now: Date,
    manager?: EntityManager,
  ): Promise<UpdateResult> {
    return this.repositoryFor(manager).update(
      {
        userId,
        status: OrderStatus.PENDING,
        expiresAt: LessThanOrEqual(now),
      },
      { status: OrderStatus.EXPIRED },
    );
  }

  private repositoryFor(
    manager?: EntityManager,
  ): Repository<SubscriptionOrder> {
    return manager ? manager.getRepository(SubscriptionOrder) : this.repository;
  }
}
