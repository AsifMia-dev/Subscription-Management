import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';

describe('Subscriptions (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let userToken: string;
  let inactiveUserToken: string;
  let adminToken: string;
  let planId: string;
  let orderId: string;
  let paymentId: string;

  const password = 'password123';
  const userEmail = `billing-user-${randomUUID()}@example.com`;
  const inactiveUserEmail = `billing-inactive-${randomUUID()}@example.com`;
  const adminEmail = `billing-admin-${randomUUID()}@example.com`;
  const planPrice = 123400;

  async function register(email: string): Promise<void> {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(201);
  }

  async function login(email: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);

    return response.body.accessToken as string;
  }

  function subscribe(token: string | undefined, body: object) {
    const call = request(app.getHttpServer()).post('/api/v1/subscriptions');
    if (token) {
      call.set('Authorization', `Bearer ${token}`);
    }
    return call.send(body);
  }

  async function cleanup(): Promise<void> {
    const userFilter = `SELECT "id" FROM "users" WHERE "email" IN ($1, $2, $3)`;

    await dataSource.query(
      `DELETE FROM "payments" WHERE "orderId" IN
         (SELECT "id" FROM "subscription_orders" WHERE "userId" IN (${userFilter}))`,
      [userEmail, inactiveUserEmail, adminEmail],
    );
    await dataSource.query(
      `DELETE FROM "subscription_orders" WHERE "userId" IN (${userFilter})`,
      [userEmail, inactiveUserEmail, adminEmail],
    );
    await dataSource.query(
      `DELETE FROM "user_subscriptions" WHERE "userId" IN (${userFilter})`,
      [userEmail, inactiveUserEmail, adminEmail],
    );
    await dataSource.query(
      'DELETE FROM "users" WHERE "email" IN ($1, $2, $3)',
      [userEmail, inactiveUserEmail, adminEmail],
    );

    if (planId) {
      await dataSource.query('DELETE FROM "plans" WHERE "id" = $1', [planId]);
    }
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    dataSource = app.get(DataSource);

    await register(userEmail);
    userToken = await login(userEmail);

    await register(inactiveUserEmail);
    inactiveUserToken = await login(inactiveUserEmail);

    await register(adminEmail);
    await dataSource.query(
      'UPDATE "users" SET "role" = $1 WHERE "email" = $2',
      ['ADMIN', adminEmail],
    );
    adminToken = await login(adminEmail);

    const rows = (await dataSource.query(
      `INSERT INTO "plans" ("name", "billingCycle", "price", "currency", "features", "isActive")
       VALUES ('PREMIUM', 'MONTHLY', $1, 'BDT', '{}', true)
       ON CONFLICT ("name", "billingCycle")
       DO UPDATE SET "price" = EXCLUDED."price", "isActive" = true
       RETURNING "id"`,
      [planPrice],
    )) as Array<{ id: string }>;
    planId = rows[0].id;
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('rejects an anonymous request', async () => {
    await subscribe(undefined, { planId }).expect(401);
  });

  it('rejects an ADMIN', async () => {
    await subscribe(adminToken, { planId }).expect(403);
  });

  it('rejects a malformed plan id', async () => {
    await subscribe(userToken, { planId: 'not-a-uuid' }).expect(400);
  });

  it('rejects unknown fields', async () => {
    await subscribe(userToken, { planId, amount: 1 }).expect(400);
  });

  it('returns 404 for an unknown plan', async () => {
    await subscribe(userToken, { planId: randomUUID() }).expect(404);
  });

  it('creates a PENDING order and payment and returns a checkout URL', async () => {
    const response = await subscribe(userToken, { planId }).expect(201);

    orderId = response.body.orderId as string;
    paymentId = response.body.paymentId as string;

    expect(orderId).toEqual(expect.any(String));
    expect(paymentId).toEqual(expect.any(String));
    expect(response.body.checkoutUrl).toContain(
      '/api/v1/payments/gateway/callback',
    );
    expect(response.body.checkoutUrl).toContain(`paymentId=${paymentId}`);
  });

  it('persists the order as PENDING NEW with the plan price', async () => {
    const rows = (await dataSource.query(
      'SELECT * FROM "subscription_orders" WHERE "id" = $1',
      [orderId],
    )) as Array<Record<string, unknown>>;

    expect(rows).toHaveLength(1);
    const order = rows[0];
    expect(order.status).toBe('PENDING');
    expect(order.type).toBe('NEW');
    expect(order.amount).toBe(planPrice);
    expect(order.currency).toBe('BDT');
    expect(order.subscriptionId).toBeNull();

    const minutes =
      (new Date(order.expiresAt as string).getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(28);
    expect(minutes).toBeLessThan(31);
  });

  it('persists the payment as PENDING for the mock provider', async () => {
    const rows = (await dataSource.query(
      'SELECT * FROM "payments" WHERE "id" = $1',
      [paymentId],
    )) as Array<Record<string, unknown>>;

    expect(rows).toHaveLength(1);
    const payment = rows[0];
    expect(payment.status).toBe('PENDING');
    expect(payment.provider).toBe('mock');
    expect(payment.amount).toBe(planPrice);
    expect(payment.currency).toBe('BDT');
    expect(payment.orderId).toBe(orderId);
  });

  it('rejects a second checkout while the first is pending', async () => {
    await subscribe(userToken, { planId }).expect(409);
  });

  it('rejects an inactive plan', async () => {
    await dataSource.query(
      'UPDATE "plans" SET "isActive" = false WHERE "id" = $1',
      [planId],
    );

    const response = await subscribe(inactiveUserToken, { planId }).expect(400);
    expect(response.body.statusCode).toBe(400);

    await dataSource.query(
      'UPDATE "plans" SET "isActive" = true WHERE "id" = $1',
      [planId],
    );
  });
});
