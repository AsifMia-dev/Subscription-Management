import { Module } from '@nestjs/common';
import { PlansModule } from '../plans/plans.module';
import { UsersModule } from '../users/users.module';
import { BillingController } from './billing.controller';
import { CheckoutService } from './checkout.service';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';

/**
 * The only module that combines orders, payments and subscriptions
 * (architecture.md §3). It owns no table and no repository.
 */
@Module({
  imports: [
    PlansModule,
    UsersModule,
    SubscriptionsModule,
    OrdersModule,
    PaymentsModule,
  ],
  controllers: [BillingController],
  providers: [CheckoutService],
})
export class BillingModule {}
