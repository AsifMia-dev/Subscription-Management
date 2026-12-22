import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { SubscriptionOrder } from './entities/subscription-order.entity';
import { type CreateOrderRecord, OrdersRepository } from './orders.repository';

@Injectable()
export class OrdersService {
  constructor(private readonly ordersRepository: OrdersRepository) {}

  createPendingNew(
    input: CreateOrderRecord,
    manager?: EntityManager,
  ): Promise<SubscriptionOrder> {
    return this.ordersRepository.createPending(input, manager);
  }

  findPendingNew(
    userId: string,
    manager?: EntityManager,
  ): Promise<SubscriptionOrder | null> {
    return this.ordersRepository.findPendingNew(userId, manager);
  }

  expirePastDue(userId: string, manager?: EntityManager): Promise<unknown> {
    return this.ordersRepository.expirePastDue(userId, new Date(), manager);
  }

  markFailed(orderId: string, manager?: EntityManager): Promise<void> {
    return this.ordersRepository.markFailed(orderId, manager);
  }
}
