import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { Payment } from './entities/payment.entity';
import {
  type CreatePaymentRecord,
  PaymentsRepository,
} from './payments.repository';

@Injectable()
export class PaymentsService {
  constructor(private readonly paymentsRepository: PaymentsRepository) {}

  createPending(
    input: CreatePaymentRecord,
    manager?: EntityManager,
  ): Promise<Payment> {
    return this.paymentsRepository.create(input, manager);
  }

  findByOrderId(
    orderId: string,
    manager?: EntityManager,
  ): Promise<Payment | null> {
    return this.paymentsRepository.findByOrderId(orderId, manager);
  }

  setGatewaySession(
    paymentId: string,
    sessionKey: string,
    checkoutUrl: string,
    manager?: EntityManager,
  ): Promise<void> {
    return this.paymentsRepository.setGatewaySession(
      paymentId,
      sessionKey,
      checkoutUrl,
      manager,
    );
  }

  markFailed(
    paymentId: string,
    reason: string,
    manager?: EntityManager,
  ): Promise<void> {
    return this.paymentsRepository.markFailed(paymentId, reason, manager);
  }
}
