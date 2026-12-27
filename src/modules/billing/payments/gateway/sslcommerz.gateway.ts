import { Injectable, InternalServerErrorException } from '@nestjs/common';
import {
  CreatePaymentInput,
  CreatePaymentResult,
  PaymentGateway,
  VerifyPaymentResult,
} from './payment-gateway.interface';

const SESSION_PATH = '/gwprocess/v4/api.php';

@Injectable()
export class SslcommerzGateway implements PaymentGateway {
  readonly name = 'sslcommerz';

  private readonly storeId = process.env.SSLCOMMERZ_STORE_ID;
  private readonly storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;
  private readonly baseUrl = process.env.SSLCOMMERZ_BASE_URL;

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    if (!this.storeId || !this.storePassword || !this.baseUrl) {
      throw new InternalServerErrorException('SSLCommerz is not configured');
    }

    // Our amount is in paisa; SSLCommerz wants taka with two decimals.
    const totalAmount = (input.amount / 100).toFixed(2);

    const body = new URLSearchParams({
      store_id: this.storeId,
      store_passwd: this.storePassword,
      total_amount: totalAmount,
      currency: input.currency,
      tran_id: input.paymentId,
      success_url: process.env.SSLCOMMERZ_SUCCESS_URL ?? '',
      fail_url: process.env.SSLCOMMERZ_FAIL_URL ?? '',
      cancel_url: process.env.SSLCOMMERZ_CANCEL_URL ?? '',
      cus_name: 'Customer',
      cus_email: input.customerEmail,
      cus_add1: 'Dhaka',
      cus_city: 'Dhaka',
      cus_postcode: '1000',
      cus_country: 'Bangladesh',
      cus_phone: '01700000000',
      shipping_method: 'NO',
      num_of_item: '1',
      product_name: 'Subscription',
      product_category: 'subscription',
      product_profile: 'non-physical-goods',
    });

    const response = await fetch(`${this.baseUrl}${SESSION_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });

    if (!response.ok) {
      throw new InternalServerErrorException('Gateway session request failed');
    }

    console.log(response.json());

    const data = (await response.json()) as {
      status: string;
      failedreason?: string;
      GatewayPageURL?: string;
      sessionkey?: string;
    };

    if (data.status !== 'SUCCESS' || !data.GatewayPageURL || !data.sessionkey) {
      throw new InternalServerErrorException(
        `Gateway rejected session: ${data.failedreason ?? 'unknown'}`,
      );
    }

    return { checkoutUrl: data.GatewayPageURL, sessionKey: data.sessionkey };
  }

  async verifyPayment(): Promise<VerifyPaymentResult> {
    throw new Error('Not implemented yet');
  }
}
