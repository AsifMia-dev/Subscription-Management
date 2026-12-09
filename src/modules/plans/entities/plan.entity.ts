import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum PlanName {
  BASIC = 'BASIC',
  STANDARD = 'STANDARD',
  PREMIUM = 'PREMIUM',
}

export enum BillingCycle {
  MONTHLY = 'MONTHLY',
  YEARLY = 'YEARLY',
}

@Entity('plans')
@Index('UQ_plans_name_billing_cycle', ['name', 'billingCycle'], {
  unique: true,
})
@Check('CHK_plans_price_non_negative', '"price" >= 0')
export class Plan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 50 })
  name: PlanName;

  @Column({
    type: 'enum',
    enum: BillingCycle,
    enumName: 'billing_cycle',
  })
  billingCycle: BillingCycle;

  @Column({ type: 'integer' })
  price: number;

  @Column({ type: 'varchar', length: 3, default: 'BDT' })
  currency: string;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  features: Record<string, unknown>;

  @Column({ type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
