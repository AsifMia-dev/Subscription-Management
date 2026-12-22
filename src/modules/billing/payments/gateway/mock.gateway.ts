import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type {
  CreatePaymentInput,
  CreatePaymentResult,
  GatewayPaymentStatus,
  PaymentGateway,
  VerifyPaymentResult,
} from './payment-gateway.interface';

const FALLBACK_BASE_URL = 'http://localhost:3000';
const CALLBACK_PATH = '/api/v1/payments/gateway/callback';

/**
 * Stand-in for a real provider. Never calls the network: it builds a local
 * callback URL with mock data, and reads the outcome back from that data.
 * The random part (`txn`) stands in for the gateway's own reference.
 */
@Injectable()
export class MockGateway implements PaymentGateway {
  readonly name = 'mock';

  constructor(private readonly configService: ConfigService) {}

  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const transactionId = `MOCK-${randomUUID()}`;
    const url = new URL(CALLBACK_PATH, this.baseUrl());

    url.searchParams.set('paymentId', input.paymentId);
    url.searchParams.set('txn', transactionId);
    url.searchParams.set('amount', String(input.amount));
    url.searchParams.set('currency', input.currency);
    url.searchParams.set('outcome', 'success');

    return Promise.resolve({ checkoutUrl: url.toString() });
  }

  verifyPayment(
    callbackData: Record<string, unknown>,
  ): Promise<VerifyPaymentResult> {
    const paymentId = callbackData.paymentId;

    if (typeof paymentId !== 'string' || paymentId.length === 0) {
      return Promise.reject(new Error('Mock callback is missing paymentId'));
    }

    const outcome = String(callbackData.outcome ?? 'failed');

    return Promise.resolve({
      paymentId,
      status: this.toStatus(outcome),
      providerTransactionId:
        typeof callbackData.txn === 'string'
          ? callbackData.txn
          : `MOCK-${randomUUID()}`,
      amount: this.toNumber(callbackData.amount),
      currency:
        typeof callbackData.currency === 'string'
          ? callbackData.currency
          : undefined,
    });
  }

  private toStatus(outcome: string): GatewayPaymentStatus {
    if (outcome === 'success') {
      return 'COMPLETED';
    }

    if (outcome === 'cancel') {
      return 'CANCELLED';
    }

    return 'FAILED';
  }

  private toNumber(value: unknown): number | undefined {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }

  private baseUrl(): string {
    const configured = this.configService.get<string>('APP_BASE_URL');
    return configured?.trim() || FALLBACK_BASE_URL;
  }
}
