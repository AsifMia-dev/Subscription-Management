import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { CurrentUser } from '../src/common/decorators/current-user.decorator';
import { Roles } from '../src/common/decorators/roles.decorator';
import { UserRole } from '../src/common/enums/user-role.enum';
import type { AuthenticatedUser } from '../src/common/interfaces/authenticated-user.interface';
import { AppModule } from '../src/app.module';

@Controller('test-protected')
class TestProtectedController {
  @Get('user')
  @Roles(UserRole.USER)
  user(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }

  @Get('admin')
  @Roles(UserRole.ADMIN)
  admin(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}

describe('Authentication (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let accessToken: string;

  const email = `task2-${randomUUID()}@example.com`;
  const password = 'password123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestProtectedController],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await dataSource.query('DELETE FROM "users" WHERE "email" = $1', [email]);
    await app.close();
  });

  it('registers a user without exposing the password hash', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password })
      .expect(201);

    expect(response.body).toMatchObject({
      email,
      role: UserRole.USER,
    });
    expect(response.body.id).toEqual(expect.any(String));
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate registration case-insensitively', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: email.toUpperCase(), password })
      .expect(409);
  });

  it('rejects invalid credentials', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'wrong-password' })
      .expect(401);
  });

  it('logs in and returns an access token', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: email.toUpperCase(), password })
      .expect(200);

    expect(response.body).toEqual({
      accessToken: expect.any(String),
    });
    accessToken = response.body.accessToken as string;
  });

  it('rejects a protected route without a token', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/test-protected/user')
      .expect(401);
  });

  it('allows a USER token on a USER route', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/test-protected/user')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      sub: expect.any(String),
      role: UserRole.USER,
    });
  });

  it('rejects a USER token on an ADMIN-only route', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/test-protected/admin')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);
  });
});
