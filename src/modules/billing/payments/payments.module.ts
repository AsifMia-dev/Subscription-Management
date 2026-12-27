import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from './entities/payment.entity';
import { MockGateway } from './gateway/mock.gateway';
import { SslcommerzGateway } from './gateway/sslcommerz.gateway';
import {
  PAYMENT_GATEWAY_CLIENT,
  type PaymentGateway,
} from './gateway/payment-gateway.interface';
import { PaymentsRepository } from './payments.repository';
import { PaymentsService } from './payments.service';

@Module({
  imports: [TypeOrmModule.forFeature([Payment])],
  providers: [
    PaymentsService,
    PaymentsRepository,
    MockGateway,
    SslcommerzGateway,
    {
      provide: PAYMENT_GATEWAY_CLIENT,
      inject: [ConfigService, MockGateway, SslcommerzGateway],
      useFactory: (
        configService: ConfigService,
        mockGateway: MockGateway,
        sslcommerzGateway: SslcommerzGateway,
      ): PaymentGateway => {
        const configured = configService.get<string>('PAYMENT_GATEWAY');
        const provider = (configured ?? 'mock').trim().toLowerCase();

        if (provider === 'mock') {
          return mockGateway;
        }

        if (provider === 'sslcommerz') {
          return sslcommerzGateway;
        }

        throw new Error(`Payment gateway "${provider}" is not implemented yet`);
      },
    },
  ],
  exports: [PaymentsService, PAYMENT_GATEWAY_CLIENT],
})
export class PaymentsModule {}
