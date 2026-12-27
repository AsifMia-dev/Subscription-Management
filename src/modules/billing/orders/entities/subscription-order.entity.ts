import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum OrderType {
  NEW = 'NEW',
  RENEWAL = 'RENEWAL',
}

export enum OrderStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  EXPIRED = 'EXPIRED',
}

@Entity('subscription_orders')
@Index('UQ_subscription_orders_pending_user_plan', ['userId', 'planId'], {
  unique: true,
  where: `"status" = 'PENDING' AND "type" = 'NEW'`,
})
@Index('uq_one_renewal_per_period', ['subscriptionId', 'periodStart'], {
  unique: true,
  where: `"type" = 'RENEWAL'`,
})
@Index('IDX_subscription_orders_status_expires_at', ['status', 'expiresAt'])
@Index('IDX_subscription_orders_user_id', ['userId'])
@Check('CHK_subscription_orders_amount_non_negative', '"amount" >= 0')
export class SubscriptionOrder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'uuid', nullable: true })
  subscriptionId: string | null;

  @Column({ type: 'uuid' })
  planId: string;

  @Column({ type: 'enum', enum: OrderType, enumName: 'order_type' })
  type: OrderType;

  @Column({ type: 'integer' })
  amount: number;

  @Column({ type: 'varchar', length: 3 })
  currency: string;

  @Column({ type: 'timestamptz', nullable: true })
  periodStart: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  periodEnd: Date | null;

  @Column({ type: 'enum', enum: OrderStatus, enumName: 'order_status' })
  status: OrderStatus;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
