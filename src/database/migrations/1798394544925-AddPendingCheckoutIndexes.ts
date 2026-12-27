import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPendingCheckoutIndexes1798394544925 implements MigrationInterface {
  name = 'AddPendingCheckoutIndexes1798394544925';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_subscription_orders_pending_user_plan" ON "subscription_orders" ("userId", "planId") WHERE "status" = 'PENDING' AND "type" = 'NEW'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_payments_pending_order" ON "payments" ("orderId") WHERE "status" = 'PENDING'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_payments_pending_order"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_subscription_orders_pending_user_plan"`,
    );
  }
}
