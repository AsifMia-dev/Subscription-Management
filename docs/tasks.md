# Tasks

## Tasks

- [x] **Task 1: Initial Project Setup**
  - [x] Initialize NestJS project with TypeScript.
  - [x] Configure project folder structure and module organization.
  - [x] Install and configure required dependencies.
  - [x] Configure environment variables and `.env.example`.
  - [x] Set up PostgreSQL using Docker Compose.
  - [x] Configure TypeORM and database connection.
  - [x] Configure database migrations.
  - [x] Configure global request validation using `class-validator` and `class-transformer`.
  - [x] Configure Swagger API documentation.
  - [x] Configure global exception handling and consistent error responses.
  - [x] Configure Jest testing environment.
  - [x] Verify application startup and database connectivity.


- [x] Task 2: Authentication
  - API source: `api-spec.md` → `## 1. Authentication`

- [ ] Task 3: Subscription Plans
  - API source: `api-spec.md` → `## 2. Plans`

- [ ] Task 4: Initial Subscription & Checkout
  - API source: `api-spec.md` → `## 3. Subscriptions`
  - Endpoints: `POST /subscriptions`

- [ ] Task 5: Payment Verification
  - API source: `api-spec.md` → `## 4. Payments`
  - Endpoints: `POST /payments/gateway/callback`, `POST /payments/gateway/ipn`

- [ ] Task 6: Subscription Management
  - API source: `api-spec.md` → `## 3. Subscriptions`
  - Endpoints: `GET /subscriptions/me`, `POST /subscriptions/me/cancel`, `GET /subscriptions/me/entitlements`

- [ ] Task 7: Renewal
  - API source: `api-spec.md` → `## 3. Subscriptions` and `## 4. Payments`
  - Endpoints: `POST /orders/:orderId/pay`

- [ ] Task 8: Admin APIs
  - API source: `api-spec.md` → `## 2. Plans` and `## 5. Admin`

- [ ] Task 9: SSLCommerz Integration
  - API source: `api-spec.md` → `## 4. Payments`

- [ ] Task 10: Final Verification
  - API source: `api-spec.md` → All sections