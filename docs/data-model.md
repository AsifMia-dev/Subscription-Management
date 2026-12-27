# Subscription Service - Data Model (Phase 1)

Six tables for PostgreSQL, built with TypeORM. Matches `architecture.md`.

**General rules**

- IDs are UUIDs.
- Money is stored as integers in the smallest currency unit (for example paisa for BDT).
- Timestamps are `timestamptz`, stored in UTC. Every table has `createdAt`. Tables that change also have `updatedAt`.
- Orders, payments and invoices are never deleted or edited after reaching a final state.
- Plans are deactivated, not deleted. Users are not deleted in Phase 1.

---

## Relationships

```
users 1 ──── N user_subscriptions N ──── 1 plans
  │                  │
  │                  1
  │                  │
  │                  N
  ├──── N subscription_orders N ──── 1 plans
  │                  │
  │                  ├──── N payments
  │                  │
  │                  └──── 1 invoices ──── N:1 users
```

- One user has many subscriptions over time, but only one live at a time.
- One subscription has many orders (the first purchase, then renewals).
- One order has many payments (a failed attempt can be retried).
- One completed order has one invoice.

---

## Enums

| Enum                 | Values                                      |
| -------------------- | ------------------------------------------- |
| `UserRole`           | `USER`, `ADMIN`                             |
| `BillingCycle`       | `MONTHLY`, `YEARLY`                         |
| `SubscriptionStatus` | `ACTIVE`, `CANCELLED`, `EXPIRED`            |
| `OrderType`          | `NEW`, `RENEWAL`                            |
| `OrderStatus`        | `PENDING`, `COMPLETED`, `FAILED`, `EXPIRED` |
| `PaymentStatus`      | `PENDING`, `COMPLETED`, `FAILED`            |

---

## 1. users

| Field          | Type            | Notes                       |
| -------------- | --------------- | --------------------------- |
| `id`           | uuid            | Primary key                 |
| `email`        | varchar         | Unique, stored lowercase    |
| `passwordHash` | varchar         | Never returned in responses |
| `role`         | enum `UserRole` | Default `USER`              |
| `createdAt`    | timestamptz     |                             |
| `updatedAt`    | timestamptz     |                             |

---

## 2. plans

| Field          | Type                | Notes                                                 |
| -------------- | ------------------- | ----------------------------------------------------- |
| `id`           | uuid                | Primary key                                           |
| `name`         | varchar             | `BASIC`, `STANDARD` or `PREMIUM`                      |
| `billingCycle` | enum `BillingCycle` |                                                       |
| `price`        | integer             | Smallest currency unit, `>= 0`                        |
| `currency`     | varchar(3)          | Default `BDT`                                         |
| `features`     | jsonb               | Limits and flags, for example `{ "maxProducts": 50 }` |
| `isActive`     | boolean             | Default `true`. `false` hides it from new buyers      |
| `createdAt`    | timestamptz         |                                                       |
| `updatedAt`    | timestamptz         |                                                       |

**Unique:** (`name`, `billingCycle`). This lets BASIC exist as both monthly and yearly.

---

## 3. user_subscriptions

| Field          | Type                      | Notes                                |
| -------------- | ------------------------- | ------------------------------------ |
| `id`           | uuid                      | Primary key                          |
| `userId`       | uuid                      | FK to `users`                        |
| `planId`       | uuid                      | FK to `plans`                        |
| `status`       | enum `SubscriptionStatus` |                                      |
| `startDate`    | timestamptz               | When access began                    |
| `endDate`      | timestamptz               | End of the paid period               |
| `autoRenew`    | boolean                   | Default `true`. Turned off on cancel |
| `cancelledAt`  | timestamptz               | Nullable                             |
| `cancelReason` | varchar(500)              | Nullable                             |
| `createdAt`    | timestamptz               |                                      |
| `updatedAt`    | timestamptz               |                                      |

**Unique (partial):** one live subscription per user.

```sql
CREATE UNIQUE INDEX uq_one_live_subscription
  ON user_subscriptions (user_id)
  WHERE status IN ('ACTIVE', 'CANCELLED');
```

The index can't know about time, so when a user subscribes, the code first sets any of their subscriptions that are past `endDate` to `EXPIRED`.

---

## 4. subscription_orders

| Field            | Type               | Notes                                                               |
| ---------------- | ------------------ | ------------------------------------------------------------------- |
| `id`             | uuid               | Primary key                                                         |
| `userId`         | uuid               | FK to `users`                                                       |
| `subscriptionId` | uuid               | FK to `user_subscriptions`. Null for a `NEW` order until it is paid |
| `planId`         | uuid               | FK to `plans`                                                       |
| `type`           | enum `OrderType`   | `NEW` or `RENEWAL`                                                  |
| `amount`         | integer            | Price at the time of purchase                                       |
| `currency`       | varchar(3)         |                                                                     |
| `periodStart`    | timestamptz        | Renewal: previous `endDate`. New: set when paid                     |
| `periodEnd`      | timestamptz        | Renewal: `periodStart` plus one cycle. New: set when paid           |
| `status`         | enum `OrderStatus` |                                                                     |
| `expiresAt`      | timestamptz        | When an unpaid order stops being payable                            |
| `createdAt`      | timestamptz        |                                                                     |
| `updatedAt`      | timestamptz        |                                                                     |

**Unique (partial):** only one renewal order per subscription and period.

```sql
CREATE UNIQUE INDEX uq_one_renewal_per_period
  ON subscription_orders (subscription_id, period_start)
  WHERE type = 'RENEWAL';
```

The amount is copied from the plan at purchase time, so later price changes do not alter past orders.

---

## 5. payments

| Field           | Type                 | Notes                                                           |
| --------------- | -------------------- | --------------------------------------------------------------- |
| `id`            | uuid                 | Primary key. Sent to the gateway as the transaction ID          |
| `orderId`       | uuid                 | FK to `subscription_orders`                                     |
| `provider`      | varchar              | `mock` or `sslcommerz`                                          |
| `sessionKey`    | varchar              | The gateway session key from session creation. Null until known |
| `amount`        | integer              |                                                                 |
| `currency`      | varchar(3)           |                                                                 |
| `status`        | enum `PaymentStatus` |                                                                 |
| `failureReason` | varchar              | Nullable                                                        |
| `createdAt`     | timestamptz          |                                                                 |
| `updatedAt`     | timestamptz          |                                                                 |

---

## 6. invoices

| Field           | Type        | Notes                                                      |
| --------------- | ----------- | ---------------------------------------------------------- |
| `id`            | uuid        | Primary key                                                |
| `invoiceNumber` | varchar     | Unique, for example `INV-000001`                           |
| `orderId`       | uuid        | FK to `subscription_orders`. Unique, one invoice per order |
| `userId`        | uuid        | FK to `users`                                              |
| `amount`        | integer     | Same as the paid order                                     |
| `currency`      | varchar(3)  |                                                            |
| `issuedAt`      | timestamptz |                                                            |
| `createdAt`     | timestamptz |                                                            |

The number comes from a PostgreSQL sequence so two invoices can never get the same number. The code formats it as `INV-` plus the zero-padded sequence value.

---

## Indexes for Lookups

| Table                 | Index                   | Used for                                        |
| --------------------- | ----------------------- | ----------------------------------------------- |
| `user_subscriptions`  | (`status`, `endDate`)   | Daily job finding due and expired subscriptions |
| `subscription_orders` | (`status`, `expiresAt`) | Daily job expiring unpaid orders                |
| `subscription_orders` | (`userId`)              | Order history                                   |
| `payments`            | (`orderId`)             | Payments for an order                           |
| `invoices`            | (`userId`)              | Invoice list                                    |

Foreign key columns are indexed by default in most setups, but confirm this after the first migration.

---

## Seed Data

- One `ADMIN` user, created by a seed script using values from `.env`.
- Three monthly plans to start (yearly versions can be added later). Prices are yours to choose.

| Plan     | Example `features`                                  |
| -------- | --------------------------------------------------- |
| BASIC    | `{ "maxProducts": 50, "maxImagesPerProduct": 5 }`   |
| STANDARD | `{ "maxProducts": 200, "maxImagesPerProduct": 10 }` |
| PREMIUM  | `{ "maxProducts": -1, "maxImagesPerProduct": 10 }`  |

`-1` means unlimited.
