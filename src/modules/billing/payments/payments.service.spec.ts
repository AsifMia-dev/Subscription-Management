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
    checkoutUrl: null,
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
    findByOrderId: jest.Mock;
    setGatewaySession: jest.Mock;
    markFailed: jest.Mock;
  };

  beforeEach(async () => {
    repository = {
      create: jest.fn(),
      findByOrderId: jest.fn(),
      setGatewaySession: jest.fn(),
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

  it('finds the full payment for an order', async () => {
    const payment = buildPayment({ orderId: 'order-1' });
    repository.findByOrderId.mockResolvedValue(payment);

    const result = await service.findByOrderId('order-1');

    expect(result).toBe(payment);
    expect(repository.findByOrderId).toHaveBeenCalledWith('order-1', undefined);
  });

  it('saves the gateway session key and checkout URL by payment id', async () => {
    await service.setGatewaySession(
      'payment-1',
      'session-1',
      'http://localhost:3000/pay',
    );

    expect(repository.setGatewaySession).toHaveBeenCalledWith(
      'payment-1',
      'session-1',
      'http://localhost:3000/pay',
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
