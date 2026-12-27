import { Test } from '@nestjs/testing';
import { Payment, PaymentStatus } from './entities/payment.entity';
import { PaymentsRepository } from './payments.repository';
import { PaymentsService } from './payments.service';

const createdAt = new Date('2026-01-01T00:00:00.000Z');

function buildPayment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 'payment-1',
    orderId: 'order-1',
    provider: 'mock',
    sessionKey: null,
    amount: 45000,
    currency: 'BDT',
    status: PaymentStatus.PENDING,
    failureReason: null,
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

describe('PaymentsService', () => {
  let service: PaymentsService;
  let repository: {
    create: jest.Mock;
    setSessionKey: jest.Mock;
    markFailed: jest.Mock;
  };

  beforeEach(async () => {
    repository = {
      create: jest.fn(),
      setSessionKey: jest.fn(),
      markFailed: jest.fn(),
    };

    const module = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PaymentsRepository, useValue: repository },
      ],
    }).compile();

    service = module.get(PaymentsService);
  });

  it('creates a pending payment', async () => {
    const input = {
      orderId: 'order-1',
      provider: 'mock',
      amount: 45000,
      currency: 'BDT',
    };
    repository.create.mockResolvedValue(buildPayment());

    await service.createPending(input);

    expect(repository.create).toHaveBeenCalledWith(input, undefined);
  });

  it('saves the gateway session key by payment id', async () => {
    await service.setSessionKey('payment-1', 'session-1');

    expect(repository.setSessionKey).toHaveBeenCalledWith(
      'payment-1',
      'session-1',
      undefined,
    );
  });

  it('marks a payment failed by id with a reason', async () => {
    await service.markFailed('payment-1', 'gateway down');

    expect(repository.markFailed).toHaveBeenCalledWith(
      'payment-1',
      'gateway down',
      undefined,
    );
  });
});
