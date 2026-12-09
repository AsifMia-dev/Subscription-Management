import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import {
  BillingCycle,
  PlanName,
} from '../src/modules/plans/entities/plan.entity';

const TEST_NAME = PlanName.PREMIUM;
const TEST_CYCLE = BillingCycle.YEARLY;

describe('Plans (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let adminToken: string;
  let userToken: string;
  let planId: string;

  const password = 'password123';
  const adminEmail = `plans-admin-${randomUUID()}@example.com`;
  const userEmail = `plans-user-${randomUUID()}@example.com`;

  const validPlan = {
    name: TEST_NAME,
    billingCycle: TEST_CYCLE,
    price: 499900,
  };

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

  function postPlan(token: string | undefined, body: object) {
    const call = request(app.getHttpServer()).post('/api/v1/admin/plans');
    if (token) {
      call.set('Authorization', `Bearer ${token}`);
    }
    return call.send(body);
  }

  function patchPlan(token: string, id: string, body: object) {
    return request(app.getHttpServer())
      .patch(`/api/v1/admin/plans/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    dataSource = app.get(DataSource);

    await dataSource.query(
      'DELETE FROM "plans" WHERE "name" = $1 AND "billingCycle" = $2',
      [TEST_NAME, TEST_CYCLE],
    );

    await register(adminEmail);
    await dataSource.query(
      'UPDATE "users" SET "role" = $1 WHERE "email" = $2',
      ['ADMIN', adminEmail],
    );
    adminToken = await login(adminEmail);

    await register(userEmail);
    userToken = await login(userEmail);
  });

  afterAll(async () => {
    await dataSource.query(
      'DELETE FROM "plans" WHERE "name" = $1 AND "billingCycle" = $2',
      [TEST_NAME, TEST_CYCLE],
    );
    await dataSource.query('DELETE FROM "users" WHERE "email" IN ($1, $2)', [
      adminEmail,
      userEmail,
    ]);
    await app.close();
  });

  it('lists active plans publicly', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/plans')
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
  });

  it('rejects plan creation without a token', async () => {
    await postPlan(undefined, validPlan).expect(401);
  });

  it('rejects plan creation by a USER', async () => {
    await postPlan(userToken, validPlan).expect(403);
  });

  it('creates a plan as ADMIN and defaults currency and features', async () => {
    const response = await postPlan(adminToken, validPlan).expect(201);

    expect(response.body).toMatchObject({
      name: TEST_NAME,
      billingCycle: TEST_CYCLE,
      price: 499900,
      currency: 'BDT',
      features: {},
      isActive: true,
    });
    expect(response.body.id).toEqual(expect.any(String));
    planId = response.body.id as string;
  });

  it('includes the new plan in the public list', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/plans')
      .expect(200);

    const ids = (response.body as Array<{ id: string }>).map((plan) => plan.id);
    expect(ids).toContain(planId);
  });

  it('rejects a duplicate name and billing cycle', async () => {
    await postPlan(adminToken, validPlan).expect(409);
  });

  it('rejects invalid plan data', async () => {
    await postPlan(adminToken, {
      name: 'GOLD',
      billingCycle: 'WEEKLY',
      price: -5,
    }).expect(400);
  });

  it('rejects unknown fields', async () => {
    await postPlan(adminToken, { ...validPlan, unexpectedField: true }).expect(
      400,
    );
  });

  it('updates plan details', async () => {
    const response = await patchPlan(adminToken, planId, {
      price: 399900,
      features: { maxProducts: 500 },
    }).expect(200);

    expect(response.body).toMatchObject({
      id: planId,
      price: 399900,
      features: { maxProducts: 500 },
    });
  });

  it('deactivates a plan and hides it from the public list', async () => {
    const response = await patchPlan(adminToken, planId, {
      isActive: false,
    }).expect(200);

    expect(response.body.isActive).toBe(false);

    const list = await request(app.getHttpServer())
      .get('/api/v1/plans')
      .expect(200);

    const ids = (list.body as Array<{ id: string }>).map((plan) => plan.id);
    expect(ids).not.toContain(planId);
  });

  it('returns 404 for an unknown plan id', async () => {
    await patchPlan(adminToken, randomUUID(), { price: 100 }).expect(404);
  });

  it('returns 400 for a malformed plan id', async () => {
    await patchPlan(adminToken, 'not-a-uuid', { price: 100 }).expect(400);
  });

  it('rejects an empty update', async () => {
    await patchPlan(adminToken, planId, {}).expect(400);
  });
});
