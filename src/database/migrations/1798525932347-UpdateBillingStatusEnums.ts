import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateBillingStatusEnums1798525932347 implements MigrationInterface {
  name = 'UpdateBillingStatusEnums1798525932347';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_subscription_orders_pending_user_plan"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."order_status" RENAME TO "order_status_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."order_status" AS ENUM('PENDING', 'PAID', 'EXPIRED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" ALTER COLUMN "status" TYPE "public"."order_status" USING "status"::"text"::"public"."order_status"`,
    );
    await queryRunner.query(`DROP TYPE "public"."order_status_old"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_subscription_orders_pending_user_plan" ON "subscription_orders" ("userId", "planId") WHERE "status" = 'PENDING' AND "type" = 'NEW'`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_payments_pending_order"`);
    await queryRunner.query(
      `ALTER TYPE "public"."payment_status" RENAME TO "payment_status_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ALTER COLUMN "status" TYPE "public"."payment_status" USING "status"::"text"::"public"."payment_status"`,
    );
    await queryRunner.query(`DROP TYPE "public"."payment_status_old"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_payments_pending_order" ON "payments" ("orderId") WHERE "status" = 'PENDING'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_subscription_orders_pending_user_plan"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."order_status" RENAME TO "order_status_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."order_status" AS ENUM('PENDING', 'COMPLETED', 'FAILED', 'EXPIRED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription_orders" ALTER COLUMN "status" TYPE "public"."order_status" USING "status"::"text"::"public"."order_status"`,
    );
    await queryRunner.query(`DROP TYPE "public"."order_status_old"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_subscription_orders_pending_user_plan" ON "subscription_orders" ("userId", "planId") WHERE "status" = 'PENDING' AND "type" = 'NEW'`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_payments_pending_order"`);
    await queryRunner.query(
      `ALTER TYPE "public"."payment_status" RENAME TO "payment_status_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payment_status" AS ENUM('PENDING', 'COMPLETED', 'FAILED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ALTER COLUMN "status" TYPE "public"."payment_status" USING "status"::"text"::"public"."payment_status"`,
    );
    await queryRunner.query(`DROP TYPE "public"."payment_status_old"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_payments_pending_order" ON "payments" ("orderId") WHERE "status" = 'PENDING'`,
    );
  }
}
