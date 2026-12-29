import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowMultiplePlanSubscriptions1798569026293 implements MigrationInterface {
  name = 'AllowMultiplePlanSubscriptions1798569026293';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_one_live_subscription"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_one_live_subscription" ON "user_subscriptions" ("userId", "planId") WHERE "status" IN ('ACTIVE', 'CANCELLED')`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_one_live_subscription"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_one_live_subscription" ON "user_subscriptions" ("userId") WHERE "status" IN ('ACTIVE', 'CANCELLED')`,
    );
  }
}
