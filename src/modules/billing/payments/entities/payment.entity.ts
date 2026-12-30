import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { SubscriptionOrder } from '../../orders/entities/subscription-order.entity';

export enum PaymentStatus {
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

@Entity('payments')
@Index('IDX_payments_order_id', ['orderId'])
@Index('UQ_payments_pending_order', ['orderId'], {
  unique: true,
  where: `"status" = 'PENDING'`,
})
@Check('CHK_payments_amount_non_negative', '"amount" >= 0')
export class Payment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  orderId: string;

  @ManyToOne(() => SubscriptionOrder, { nullable: false })
  @JoinColumn({ name: 'orderId' })
  order?: SubscriptionOrder;

  @Column({ type: 'varchar', length: 30 })
  provider: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  sessionKey: string | null;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  checkoutUrl: string | null;

  @Column({ type: 'integer' })
  amount: number;

  @Column({ type: 'varchar', length: 3 })
  currency: string;

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    enumName: 'payment_status',
  })
  status: PaymentStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  failureReason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
