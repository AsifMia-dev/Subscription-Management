import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBillingTables1796826550601 implements MigrationInterface {
  name = 'CreateBillingTables1796826550601';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."order_type" AS ENUM('NEW', 'RENEWAL')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."order_status" AS ENUM('PENDING', 'COMPLETED', 'FAILED', 'EXPIRED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "subscription_orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "subscriptionId" uuid, "planId" uuid NOT NULL, "type" "public"."order_type" NOT NULL, "amount" integer NOT NULL, "currency" character varying(3) NOT NULL, "periodStart" TIMESTAMP WITH TIME ZONE, "periodEnd" TIMESTAMP WITH TIME ZONE, "status" "public"."order_status" NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_subscription_orders_amount_non_negative" CHECK ("amount" >= 0), CONSTRAINT "PK_11832dff4489bad772660b13a50" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_subscription_orders_user_id" ON "subscription_orders"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_subscription_orders_status_expires_at" ON "subscription_orders"  ("status", "expiresAt") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_one_renewal_per_period" ON "subscription_orders"  ("subscriptionId", "periodStart") WHERE "type" = 'RENEWAL'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'COMPLETED', 'FAILED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "orderId" uuid NOT NULL, "provider" character varying(30) NOT NULL, "providerTransactionId" character varying(255), "amount" integer NOT NULL, "currency" character varying(3) NOT NULL, "status" "public"."payment_status" NOT NULL, "failureReason" character varying(500), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_payments_amount_non_negative" CHECK ("amount" >= 0), CONSTRAINT "PK_197ab7af18c93fbb0c9b28b4a59" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_payments_order_id" ON "payments"  ("orderId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_provider_transaction" ON "payments"  ("provider", "providerTransactionId") WHERE "providerTransactionId" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."subscription_status" AS ENUM('ACTIVE', 'CANCELLED', 'EXPIRED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "planId" uuid NOT NULL, "status" "public"."subscription_status" NOT NULL, "startDate" TIMESTAMP WITH TIME ZONE NOT NULL, "endDate" TIMESTAMP WITH TIME ZONE NOT NULL, "autoRenew" boolean NOT NULL DEFAULT true, "cancelledAt" TIMESTAMP WITH TIME ZONE, "cancelReason" character varying(500), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_9e928b0954e51705ab44988812c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_user_subscriptions_status_end_date" ON "user_subscriptions"  ("status", "endDate") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_one_live_subscription" ON "user_subscriptions"  ("userId") WHERE "status" IN ('ACTIVE', 'CANCELLED')`,
    );

    // Foreign keys are added here because entities use plain uuid columns
    // (no TypeORM relations), so the generator cannot infer them.
    await queryRunner.query(
      `ALTER TABLE "user_subscriptions" ADD CONSTRAINT "FK_user_subscriptions_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_subscriptions" ADD CONSTRAINT "FK_user_subscriptions_plan" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" ADD CONSTRAINT "FK_subscription_orders_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" ADD CONSTRAINT "FK_subscription_orders_plan" FOREIGN KEY ("planId") REFERENCES "plans"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" ADD CONSTRAINT "FK_subscription_orders_subscription" FOREIGN KEY ("subscriptionId") REFERENCES "user_subscriptions"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD CONSTRAINT "FK_payments_order" FOREIGN KEY ("orderId") REFERENCES "subscription_orders"("id") ON DELETE RESTRICT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payments" DROP CONSTRAINT "FK_payments_order"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" DROP CONSTRAINT "FK_subscription_orders_subscription"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" DROP CONSTRAINT "FK_subscription_orders_plan"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" DROP CONSTRAINT "FK_subscription_orders_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_subscriptions" DROP CONSTRAINT "FK_user_subscriptions_plan"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_subscriptions" DROP CONSTRAINT "FK_user_subscriptions_user"`,
    );
    await queryRunner.query(`DROP INDEX "public"."uq_one_live_subscription"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_user_subscriptions_status_end_date"`,
    );
    await queryRunner.query(`DROP TABLE "user_subscriptions"`);
    await queryRunner.query(`DROP TYPE "public"."subscription_status"`);
    await queryRunner.query(`DROP INDEX "public"."uq_provider_transaction"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_payments_order_id"`);
    await queryRunner.query(`DROP TABLE "payments"`);
    await queryRunner.query(`DROP TYPE "public"."payment_status"`);
    await queryRunner.query(`DROP INDEX "public"."uq_one_renewal_per_period"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_subscription_orders_status_expires_at"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_subscription_orders_user_id"`,
    );
    await queryRunner.query(`DROP TABLE "subscription_orders"`);
    await queryRunner.query(`DROP TYPE "public"."order_status"`);
    await queryRunner.query(`DROP TYPE "public"."order_type"`);
  }
}
