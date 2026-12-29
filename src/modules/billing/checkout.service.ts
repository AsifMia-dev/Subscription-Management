import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { PlansService } from '../plans/plans.service';
import { UsersService } from '../users/users.service';
import type { CheckoutResponseDto } from './dto/checkout-response.dto';
import { OrdersService } from './orders/orders.service';
import {
  PAYMENT_GATEWAY_CLIENT,
  type PaymentGateway,
} from './payments/gateway/payment-gateway.interface';
import { PaymentsService } from './payments/payments.service';
import { SubscriptionsService } from './subscriptions/subscriptions.service';

const FALLBACK_ORDER_EXPIRY_MINUTES = 30;

/**
 * Orchestrates `architecture.md` §8.1: one transaction creates the PENDING
 * order and payment, then the gateway is asked for a checkout URL.
 */
@Injectable()
export class CheckoutService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly plansService: PlansService,
    private readonly usersService: UsersService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly ordersService: OrdersService,
    private readonly paymentsService: PaymentsService,
    @Inject(PAYMENT_GATEWAY_CLIENT)
    private readonly gateway: PaymentGateway,
  ) {}

  async subscribe(
    userId: string,
    planId: string,
  ): Promise<CheckoutResponseDto> {
    const plan = await this.plansService.findById(planId);

    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    if (!plan.isActive) {
      throw new BadRequestException('Plan is not available');
    }

    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const expiresAt = new Date(Date.now() + this.orderExpiryMinutes() * 60_000);

    const { order, payment } = await this.dataSource.transaction(
      async (manager) => {
        await this.subscriptionsService.expirePastDue(userId, manager);
        await this.ordersService.expirePastDue(userId, manager);

        const live = await this.subscriptionsService.findLive(
          userId,
          planId,
          manager,
        );

        if (live) {
          throw new ConflictException(
            'You already have an active subscription to this plan',
          );
        }

        const pending = await this.ordersService.findPendingNew(
          userId,
          manager,
        );

        if (pending) {
          throw new ConflictException('A checkout is already pending');
        }

        const createdOrder = await this.ordersService.createPendingNew(
          {
            userId,
            planId,
            amount: plan.price,
            currency: plan.currency,
            expiresAt,
          },
          manager,
        );

        const createdPayment = await this.paymentsService.createPending(
          {
            orderId: createdOrder.id,
            provider: this.gateway.name,
            amount: plan.price,
            currency: plan.currency,
          },
          manager,
        );

        return { order: createdOrder, payment: createdPayment };
      },
    );

    try {
      const { checkoutUrl, sessionKey } = await this.gateway.createPayment({
        paymentId: payment.id,
        amount: payment.amount,
        currency: payment.currency,
        customerEmail: user.email,
      });

      await this.paymentsService.setSessionKey(payment.id, sessionKey);

      return {
        orderId: order.id,
        paymentId: payment.id,
        checkoutUrl,
      };
    } catch (error) {
      // await this.markCheckoutFailed(order.id, payment.id, error);
      throw new BadGatewayException('Payment gateway is unavailable');
    }
  }

  private async markCheckoutFailed(
    orderId: string,
    paymentId: string,
    error: unknown,
  ): Promise<void> {
    const reason = error instanceof Error ? error.message : String(error);

    await this.dataSource.transaction(async (manager) => {
      await this.paymentsService.markFailed(paymentId, reason, manager);
      // await this.ordersService.markFailed(orderId, manager);
    });
  }

  private orderExpiryMinutes(): number {
    const configured = Number(
      this.configService.get<string>('ORDER_EXPIRY_MINUTES'),
    );

    return Number.isFinite(configured) && configured > 0
      ? configured
      : FALLBACK_ORDER_EXPIRY_MINUTES;
  }
}
