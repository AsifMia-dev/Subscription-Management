export const PAYMENT_GATEWAY_CLIENT = 'PAYMENT_GATEWAY_CLIENT';

/** Verified result reported by the gateway; CANCELLED becomes FAILED locally. */
export type GatewayPaymentStatus = 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface CreatePaymentInput {
  /** Our payment ID, sent to the gateway as the transaction ID. */
  paymentId: string;
  /** Smallest currency unit. */
  amount: number;
  currency: string;
  customerEmail: string;
}

export interface CreatePaymentResult {
  checkoutUrl: string;
}

export interface VerifyPaymentResult {
  paymentId: string;
  status: GatewayPaymentStatus;
  providerTransactionId?: string;
  amount?: number;
  currency?: string;
}

export interface PaymentGateway {
  /** Stored on the payment row, for example `mock` or `sslcommerz`. */
  readonly name: string;

  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;

  verifyPayment(
    callbackData: Record<string, unknown>,
  ): Promise<VerifyPaymentResult>;
}
