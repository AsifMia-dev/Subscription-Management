# Subscription Service - Architecture (Phase 1)

How Phase 1 is built. See `product-requirements.md` for what and why, and `subscription-features-phase1.md` for feature details.

---

## 1. Stack

| Part                | Choice                                                               |
| ------------------- | -------------------------------------------------------------------- |
| Framework           | NestJS, TypeScript                                                   |
| Database            | PostgreSQL (run with Docker)                                         |
| ORM                 | TypeORM                                                              |
| Auth                | JWT access token, bcrypt passwords                                   |
| Payment gateway     | SSLCommerz sandbox, behind an interface, with a mock for development |
| Scheduled job       | `@nestjs/schedule` (one daily job)                                   |
| Validation and docs | `class-validator`, Swagger                                           |
| Tests               | Jest                                                                 |

**Not in Phase 1:** RabbitMQ, Redis, caching, refresh tokens, OAuth, real emails (messages are logged to the console).

---

## 2. Big Picture

```
Client ───► NestJS app ───► PostgreSQL
               │  ▲
               ▼  │ callback (IPN / return URL)
            SSLCommerz
```

One application, one database. All state lives in PostgreSQL.

---

## 3. Modules

| Module                | Owns                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `UsersModule`         | User table, find and create user                                                              |
| `AuthModule`          | Register, login, JWT, role guard                                                              |
| `PlansModule`         | Plan table, plan CRUD, public plan list                                                       |
| `SubscriptionsModule` | Subscription table, status rules, entitlements                                                |
| `OrdersModule`        | Order table (new and renewal orders)                                                          |
| `PaymentsModule`      | Payment table, the `PaymentGateway` interface and its adapters                                |
| `InvoicesModule`      | Invoice table, invoice list                                                                   |
| `BillingModule`       | The flows that combine the others: checkout, payment result, renewal, cancellation, daily job |

### Dependency rules

```
BillingModule ──► Plans, Subscriptions, Orders, Payments, Invoices
AuthModule    ──► Users
```

1. `BillingModule` is the only module that combines orders, payments and subscriptions. The others don't import each other.
2. Only `SubscriptionsModule` changes a subscription's status.
3. Controllers only validate input and call one service method.

Admin endpoints sit in each module in a separate controller protected by the `ADMIN` role.

---

## 4. Folder Structure

```
subscription-platform/
  AGENTS.md
  docs/
    product-requirements.md
    subscription-features-phase1.md
    subscription-features.md
    architecture.md
    tasks.md
  docker-compose.yml
  .env
  .env.example
  src/
    main.ts
    app.module.ts
    common/
      guards/            (JwtAuthGuard, RolesGuard)
      decorators/        (Roles, CurrentUser)
    modules/
      users/
      auth/
      plans/
      invoices/
      billing/
        checkout.service.ts
        payment-result.service.ts
        renewal.service.ts
        billing.scheduler.ts        (daily job)
        billing.controller.ts
        payment-callback.controller.ts
        subscriptions/              (own module)
          subscription-status.ts    (allowed status changes)
        orders/                     (own module)
        payments/                   (own module)
          gateway/
            payment-gateway.interface.ts
            mock.gateway.ts
            sslcommerz.gateway.ts
  test/
```

Each module has: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `entities/`, `dto/`.

The subscription, order and payment modules live under `billing/` for grouping, but each is still its own Nest module. Only `BillingModule` imports the other three.

---

## 5. Tables

| Table                 | Purpose                         | Key rules                                                  |
| --------------------- | ------------------------------- | ---------------------------------------------------------- |
| `users`               | Accounts                        | Unique email, role USER or ADMIN                           |
| `plans`               | What can be bought              | Price as integer, features as JSON                         |
| `user_subscriptions`  | A user's subscription           | Only one live subscription per user (partial unique index) |
| `subscription_orders` | One row per purchase or renewal | Unique on subscription and period for renewals             |
| `payments`            | One row per payment attempt     | Unique gateway transaction ID                              |
| `invoices`            | One row per completed payment   | Unique invoice number                                      |

Field lists are in the entity files once built. Keep `synchronize: false` in every environment and manage schema changes only through TypeORM migrations.

**Money:** stored as integers in the smallest unit. The SSLCommerz adapter converts to and from the decimal format the gateway uses.

---

## 6. Subscription Status Rules

```
ACTIVE ──► CANCELLED ──► EXPIRED
ACTIVE ──────────────────► EXPIRED
```

Kept in one small file (`subscription-status.ts`) as a map of allowed changes. `SubscriptionsService` is the only code that updates a status, and it rejects any change not in the map.

**Access check:** a user has access when status is ACTIVE, or CANCELLED and the end date has not passed.

---

## 7. Payment Gateway Interface

All gateway code sits behind one interface so the rest of the app never knows which gateway is used.

```typescript
export interface PaymentGateway {
  // Start a payment, get the page where the user pays.
  createPayment(input: {
    paymentId: string; // our payment ID, sent to the gateway as the transaction ID
    amount: number; // smallest unit
    currency: string;
    customerEmail: string;
  }): Promise<{ checkoutUrl: string; sessionKey: string }>;

  // Ask the gateway whether this payment really succeeded.
  verifyPayment(callbackData: Record<string, any>): Promise<{
    paymentId: string;
    status: 'COMPLETED' | 'FAILED' | 'CANCELLED';
    amount?: number;
    currency?: string;
  }>;
}
```

- `MockGateway` is used first. It returns a fake checkout URL and lets you trigger success or failure yourself.
- `SslcommerzGateway` is added last (build step 8). Which implementation runs is chosen by the `PAYMENT_GATEWAY` environment variable.
- SSLCommerz details (session request, success/fail/cancel URLs, IPN, validation call) go in a separate `payment-integration.md`, written from the SSLCommerz docs when you reach step 8.

---

## 8. Flows

### 8.1 Subscribe

```
POST /subscriptions
 1. Check the user has no live subscription
 2. Check the plan is active
 3. In one transaction: create order (PENDING) + payment (PENDING)
 4. gateway.createPayment()
 5. Return checkoutUrl
```

### 8.2 Payment result (one shared step)

The gateway tells us the result in two ways: the user's browser returns to our return URL, and the gateway sends a server-to-server notification (IPN). **Both call the same function**, and both verify with the gateway first. Nothing in the callback data is trusted until `verifyPayment` confirms it.

```
PaymentResultService.process(callbackData)
 1. verified = gateway.verifyPayment(callbackData)
 2. Start a transaction
 3. Lock the payment row
 4. If the payment is no longer PENDING → stop (already handled)
 5. Check verified amount and currency match our order
 6. COMPLETED:
      payment COMPLETED, order COMPLETED
      new order      → create subscription ACTIVE (start now, end = start + one cycle)
      renewal order  → extend end date by one cycle from the previous end date
      create invoice
    FAILED or CANCELLED:
      payment FAILED, order FAILED
 7. Commit
 8. Log a message (stands in for an email)
```

Step 4 gives idempotency: handling the same result twice does nothing the second time. If a successful result arrives for an order that already expired, step 6 still applies, because the gateway's status is the truth.

**Local development note:** the gateway's IPN cannot reach `localhost`. Use a tunnel tool such as ngrok to test IPN, or rely on the return URL, which reaches the same function.

### 8.3 Renewal (auto-renewal logic)

SSLCommerz is assumed to have no automatic charging for this integration (confirm in its docs), so renewal is: **the system prepares the renewal, the user pays it.**

```
Daily job
 1. Find ACTIVE subscriptions with autoRenew = true, ending within the renewal window
    (Proposed: 3 days), with no renewal order for that period yet
    → create a renewal order (PENDING, expires at the current end date)
 2. User pays it with POST /orders/:id/pay → same flow as subscribe (steps 3 to 5 of 8.1)
 3. Payment result (8.2) extends the end date
```

If the renewal is not paid, step 1 of 8.4 expires the subscription at its end date.

### 8.4 Expiry (same daily job)

```
 1. ACTIVE or CANCELLED subscriptions past their end date → EXPIRED
 2. PENDING orders past their expiry time → EXPIRED
```

### 8.5 Cancel

```
POST /subscriptions/me/cancel
 → only if ACTIVE
 → autoRenew = false, status CANCELLED, save cancelledAt and reason
 → access continues until the end date
```

### 8.6 Entitlements

```
GET /subscriptions/me/entitlements
 → load subscription and plan
 → return { hasAccess, status, plan, endDate, limits }
```

---

## 9. Authentication

```
Request → JwtAuthGuard → RolesGuard → Controller
```

- Login returns one JWT with `sub` (user ID) and `role`. Expiry is set by an environment variable.
- A global guard protects every route. Public routes (plans, register, login, gateway callbacks) are marked with a `@Public()` decorator.
- Gateway callbacks are public, but nothing in them is trusted until verified with the gateway.
- User-facing endpoints always use the user ID from the token, never from the request body.

---

## 10. Configuration

```
PORT=3000
DATABASE_URL=
JWT_SECRET=
JWT_EXPIRES_IN=1d
PAYMENT_GATEWAY=mock
APP_BASE_URL=
SSLCOMMERZ_STORE_ID=
SSLCOMMERZ_STORE_PASSWORD=
DEFAULT_CURRENCY=BDT
ORDER_EXPIRY_MINUTES=30
RENEWAL_WINDOW_DAYS=3
```

Keep secrets only in `.env`. Commit `.env.example` with fake values.

---

## 11. Build Order

| Step | Build                                              | Done when                                                                                       |
| ---- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1    | Project, Docker Postgres, TypeORM, config, Swagger | App starts and connects to the database                                                         |
| 2    | Users and auth                                     | Register, login, and a protected route work                                                     |
| 3    | Plans                                              | Admin creates plans, anyone lists them                                                          |
| 4    | Orders, payments, mock gateway, subscribe          | Subscribe returns a checkout URL and creates PENDING rows                                       |
| 5    | Payment result with invoice                        | Mock success makes the subscription ACTIVE and creates an invoice; repeating it changes nothing |
| 6    | Cancellation, expiry job, entitlements             | Cancelled access lasts until the end date, then stops                                           |
| 7    | Renewal                                            | The daily job creates a renewal order, paying it extends the end date                           |
| 8    | SSLCommerz adapter                                 | A sandbox payment activates a subscription                                                      |

Steps 1 to 7 need no real gateway.

---

## 12. Tests

Only the parts that must not break:

- Handling the same payment result twice activates once
- A failed payment creates no subscription
- Renewal extends the end date from the previous end date
- Expired subscriptions get no entitlements
- A USER cannot call an admin endpoint
