import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Payment, PaymentStatus } from './entities/payment.entity';

export interface CreatePaymentRecord {
  orderId: string;
  provider: string;
  amount: number;
  currency: string;
}

@Injectable()
export class PaymentsRepository {
  constructor(
    @InjectRepository(Payment)
    private readonly repository: Repository<Payment>,
  ) {}

  create(
    input: CreatePaymentRecord,
    manager?: EntityManager,
  ): Promise<Payment> {
    const repository = this.repositoryFor(manager);
    return repository.save(
      repository.create({ ...input, status: PaymentStatus.PENDING }),
    );
  }

  async setSessionKey(
    paymentId: string,
    sessionKey: string,
    manager?: EntityManager,
  ): Promise<void> {
    await this.repositoryFor(manager).update({ id: paymentId }, { sessionKey });
  }

  async markFailed(
    paymentId: string,
    reason: string,
    manager?: EntityManager,
  ): Promise<void> {
    await this.repositoryFor(manager).update(
      { id: paymentId },
      {
        status: PaymentStatus.FAILED,
        failureReason: reason.slice(0, 500),
      },
    );
  }

  private repositoryFor(manager?: EntityManager): Repository<Payment> {
    return manager ? manager.getRepository(Payment) : this.repository;
  }
}
