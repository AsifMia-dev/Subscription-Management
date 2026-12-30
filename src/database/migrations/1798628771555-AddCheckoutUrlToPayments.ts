import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCheckoutUrlToPayments1798628771555 implements MigrationInterface {
  name = 'AddCheckoutUrlToPayments1798628771555';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payments" ADD "checkoutUrl" character varying(2048)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "payments" DROP COLUMN "checkoutUrl"`);
  }
}
