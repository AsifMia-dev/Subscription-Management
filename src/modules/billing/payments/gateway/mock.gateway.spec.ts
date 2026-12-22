import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { MockGateway } from './mock.gateway';

async function buildGateway(baseUrl = 'http://localhost:3000') {
  const module = await Test.createTestingModule({
    providers: [
      MockGateway,
      {
        provide: ConfigService,
        useValue: { get: jest.fn().mockReturnValue(baseUrl) },
      },
    ],
  }).compile();

  return module.get(MockGateway);
}

describe('MockGateway', () => {
  it('is stored as the mock provider', async () => {
    const gateway = await buildGateway();

    expect(gateway.name).toBe('mock');
  });

  it('builds a local callback URL with random mock data', async () => {
    const gateway = await buildGateway();
    const input = {
      paymentId: 'payment-1',
      amount: 45000,
      currency: 'BDT',
      customerEmail: 'user@example.com',
    };

    const first = await gateway.createPayment(input);
    const second = await gateway.createPayment(input);

    const url = new URL(first.checkoutUrl);
    expect(url.pathname).toBe('/api/v1/payments/gateway/callback');
    expect(url.searchParams.get('paymentId')).toBe('payment-1');
    expect(url.searchParams.get('amount')).toBe('45000');
    expect(url.searchParams.get('currency')).toBe('BDT');
    expect(url.searchParams.get('outcome')).toBe('success');
    expect(url.searchParams.get('txn')).toMatch(/^MOCK-/);
    expect(second.checkoutUrl).not.toBe(first.checkoutUrl);
  });

  it.each([
    ['success', 'COMPLETED'],
    ['cancel', 'CANCELLED'],
    ['failed', 'FAILED'],
  ])('maps outcome %s to %s', async (outcome, expected) => {
    const gateway = await buildGateway();

    const result = await gateway.verifyPayment({
      paymentId: 'payment-1',
      txn: 'MOCK-abc',
      amount: '45000',
      currency: 'BDT',
      outcome,
    });

    expect(result.status).toBe(expected);
    expect(result.providerTransactionId).toBe('MOCK-abc');
    expect(result.amount).toBe(45000);
    expect(result.currency).toBe('BDT');
  });

  it('rejects callback data without a payment id', async () => {
    const gateway = await buildGateway();

    await expect(gateway.verifyPayment({})).rejects.toThrow(
      'missing paymentId',
    );
  });
});
