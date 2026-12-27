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

  setSessionKey(
    paymentId: string,
    sessionKey: string,
    manager?: EntityManager,
  ): Promise<void> {
    return this.paymentsRepository.setSessionKey(
      paymentId,
      sessionKey,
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
