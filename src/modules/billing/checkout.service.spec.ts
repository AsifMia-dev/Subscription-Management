import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { DataSource, EntityManager } from 'typeorm';
import { BillingCycle, Plan, PlanName } from '../plans/entities/plan.entity';
import { PlansService } from '../plans/plans.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { CheckoutService } from './checkout.service';
import {
  OrderStatus,
  OrderType,
  SubscriptionOrder,
} from './orders/entities/subscription-order.entity';
import { OrdersService } from './orders/orders.service';
import { Payment, PaymentStatus } from './payments/entities/payment.entity';
import {
  PAYMENT_GATEWAY_CLIENT,
  PaymentGateway,
} from './payments/gateway/payment-gateway.interface';
import { PaymentsService } from './payments/payments.service';
import { SubscriptionsService } from './subscriptions/subscriptions.service';

const now = new Date('2026-01-01T00:00:00.000Z');

function buildPlan(overrides: Partial<Plan> = {}): Plan {
  return {
    id: 'plan-1',
    name: PlanName.BASIC,
    billingCycle: BillingCycle.MONTHLY,
    price: 45000,
    currency: 'BDT',
    features: {},
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function buildOrder(
  overrides: Partial<SubscriptionOrder> = {},
): SubscriptionOrder {
  return {
    id: 'order-1',
    userId: 'user-1',
    subscriptionId: null,
    planId: 'plan-1',
    type: OrderType.NEW,
    amount: 45000,
    currency: 'BDT',
    periodStart: null,
    periodEnd: null,
    status: OrderStatus.PENDING,
    expiresAt: new Date(now.getTime() + 30 * 60_000),
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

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
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('CheckoutService', () => {
  let service: CheckoutService;
  let dataSource: { transaction: jest.Mock };
  let configService: { get: jest.Mock };
  let plansService: { findById: jest.Mock };
  let usersService: { findById: jest.Mock };
  let subscriptionsService: { expirePastDue: jest.Mock; findLive: jest.Mock };
  let ordersService: {
    expirePastDue: jest.Mock;
    findPendingNew: jest.Mock;
    createPendingNew: jest.Mock;
    markFailed: jest.Mock;
  };
  let paymentsService: {
    createPending: jest.Mock;
    findByOrderId: jest.Mock;
    setGatewaySession: jest.Mock;
    markFailed: jest.Mock;
  };
  let gateway: { name: string; createPayment: jest.Mock };
  let manager: EntityManager;

  beforeEach(async () => {
    manager = {} as EntityManager;
    dataSource = {
      transaction: jest.fn(
        async (work: (entityManager: EntityManager) => unknown) =>
          work(manager),
      ),
    };
    configService = { get: jest.fn().mockReturnValue('30') };
    plansService = { findById: jest.fn().mockResolvedValue(buildPlan()) };
    usersService = {
      findById: jest
        .fn()
        .mockResolvedValue({ id: 'user-1', email: 'user@example.com' }),
    };
    subscriptionsService = {
      expirePastDue: jest.fn(),
      findLive: jest.fn().mockResolvedValue(null),
    };
    ordersService = {
      expirePastDue: jest.fn(),
      findPendingNew: jest.fn().mockResolvedValue(null),
      createPendingNew: jest.fn().mockResolvedValue(buildOrder()),
      markFailed: jest.fn(),
    };
    paymentsService = {
      createPending: jest.fn().mockResolvedValue(buildPayment()),
      findByOrderId: jest.fn().mockResolvedValue(buildPayment()),
      setGatewaySession: jest.fn(),
      markFailed: jest.fn(),
    };
    gateway = {
      name: 'mock',
      createPayment: jest.fn().mockResolvedValue({
        checkoutUrl: 'http://localhost:3000/pay',
        sessionKey: 'session-1',
      }),
    };

    const module = await Test.createTestingModule({
      providers: [
        CheckoutService,
        { provide: DataSource, useValue: dataSource },
        { provide: ConfigService, useValue: configService },
        { provide: PlansService, useValue: plansService },
        { provide: UsersService, useValue: usersService },
        { provide: SubscriptionsService, useValue: subscriptionsService },
        { provide: OrdersService, useValue: ordersService },
        { provide: PaymentsService, useValue: paymentsService },
        { provide: PAYMENT_GATEWAY_CLIENT, useValue: gateway },
      ],
    }).compile();

    service = module.get(CheckoutService);
  });

  it('creates a PENDING NEW order and payment, then returns the checkout URL', async () => {
    const result = await service.subscribe('user-1', 'plan-1');

    expect(result).toEqual({
      orderId: 'order-1',
      paymentId: 'payment-1',
      checkoutUrl: 'http://localhost:3000/pay',
    });

    expect(ordersService.expirePastDue).toHaveBeenCalledWith('user-1', manager);
    expect(subscriptionsService.expirePastDue).toHaveBeenCalledWith(
      'user-1',
      manager,
    );
    expect(subscriptionsService.findLive).toHaveBeenCalledWith(
      'user-1',
      'plan-1',
      manager,
    );

    const input = ordersService.createPendingNew.mock.calls[0][0] as {
      amount: number;
      currency: string;
      expiresAt: Date;
    };
    expect(input.amount).toBe(45000);
    expect(input.currency).toBe('BDT');

    const minutes = (input.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(29.5);
    expect(minutes).toBeLessThan(30.5);

    expect(paymentsService.createPending).toHaveBeenCalledWith(
      {
        orderId: 'order-1',
        provider: 'mock',
        amount: 45000,
        currency: 'BDT',
      },
      manager,
    );
    expect(gateway.createPayment).toHaveBeenCalledWith({
      paymentId: 'payment-1',
      amount: 45000,
      currency: 'BDT',
      customerEmail: 'user@example.com',
    });
    expect(paymentsService.setGatewaySession).toHaveBeenCalledWith(
      'payment-1',
      'session-1',
      'http://localhost:3000/pay',
    );
  });

  it('throws 404 when the plan does not exist', async () => {
    plansService.findById.mockResolvedValue(null);

    await expect(service.subscribe('user-1', 'plan-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it('throws 400 when the plan is inactive', async () => {
    plansService.findById.mockResolvedValue(buildPlan({ isActive: false }));

    await expect(service.subscribe('user-1', 'plan-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('throws 409 when a live subscription exists', async () => {
    subscriptionsService.findLive.mockResolvedValue({ id: 'sub-1' });

    await expect(service.subscribe('user-1', 'plan-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(ordersService.createPendingNew).not.toHaveBeenCalled();
  });

  it('creates a payment for a pending order without a usable payment', async () => {
    ordersService.findPendingNew.mockResolvedValue(buildOrder());

    const result = await service.subscribe('user-1', 'plan-1');

    expect(paymentsService.findByOrderId).toHaveBeenCalledWith(
      'order-1',
      manager,
    );
    expect(ordersService.createPendingNew).not.toHaveBeenCalled();
    expect(paymentsService.createPending).toHaveBeenCalledWith(
      {
        orderId: 'order-1',
        provider: 'mock',
        amount: 45000,
        currency: 'BDT',
      },
      manager,
    );
    expect(result).toEqual({
      orderId: 'order-1',
      paymentId: 'payment-1',
      checkoutUrl: 'http://localhost:3000/pay',
    });
  });

  it('marks the order and payment FAILED when the gateway fails', async () => {
    gateway.createPayment.mockRejectedValue(new Error('gateway down'));

    await expect(service.subscribe('user-1', 'plan-1')).rejects.toBeInstanceOf(
      BadGatewayException,
    );

    expect(dataSource.transaction).toHaveBeenCalledTimes(2);
    expect(paymentsService.markFailed).toHaveBeenCalledWith(
      'payment-1',
      'gateway down',
      manager,
    );
    expect(ordersService.markFailed).toHaveBeenCalledWith('order-1', manager);
    expect(paymentsService.setGatewaySession).not.toHaveBeenCalled();
  });

  it('falls back to 30 minutes when ORDER_EXPIRY_MINUTES is unset', async () => {
    configService.get.mockReturnValue(undefined);

    await service.subscribe('user-1', 'plan-1');

    const input = ordersService.createPendingNew.mock.calls[0][0] as {
      expiresAt: Date;
    };
    const minutes = (input.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(29.5);
    expect(minutes).toBeLessThan(30.5);
  });
});
