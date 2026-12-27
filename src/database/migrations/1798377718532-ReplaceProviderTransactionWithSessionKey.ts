import { MigrationInterface, QueryRunner } from 'typeorm';

export class ReplaceProviderTransactionWithSessionKey1798377718532 implements MigrationInterface {
  name = 'ReplaceProviderTransactionWithSessionKey1798377718532';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."uq_provider_transaction"`);
    await queryRunner.query(
      `ALTER TABLE "payments" DROP COLUMN "providerTransactionId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD "sessionKey" character varying(255)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "sessionKey"`);
    await queryRunner.query(
      `ALTER TABLE "payments" ADD "providerTransactionId" character varying(255)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_provider_transaction" ON "payments" ("provider", "providerTransactionId") WHERE "providerTransactionId" IS NOT NULL`,
    );
  }
}
