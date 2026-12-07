# Subscription Service — API Specification (Phase 1)

**Base URL:** `/api/v1`

## 1. Authentication

| Method | Endpoint | Access | Request | Responsibility |
|---|---|---|---|---|
| POST | `/auth/register` | Public | `email`, `password` | Register a USER account |
| POST | `/auth/login` | Public | `email`, `password` | Authenticate user and return JWT access token |

## 2. Plans

| Method | Endpoint | Access | Request | Responsibility |
|---|---|---|---|---|
| GET | `/plans` | Public | — | List active subscription plans |
| POST | `/admin/plans` | ADMIN | `name`, `billingCycle`, `price`, `currency`, `features` | Create a plan |
| PATCH | `/admin/plans/:planId` | ADMIN | Plan fields to update | Update plan details or deactivate it |

## 3. Subscriptions

| Method | Endpoint | Access | Request | Responsibility |
|---|---|---|---|---|
| POST | `/subscriptions` | USER | `planId` | Create initial order and payment; return checkout URL |
| GET | `/subscriptions/me` | USER | — | Get the current user's subscription |
| POST | `/subscriptions/me/cancel` | USER | — | Cancel renewal while preserving access until the end date |
| GET | `/subscriptions/me/entitlements` | USER | — | Return current plan, access status, and feature limits |
| POST | `/orders/:orderId/pay` | USER | — | Initiate payment for an existing renewal order |

## 4. Payments

| Method | Endpoint | Access | Request | Responsibility |
|---|---|---|---|---|
| GET | `/payments/me` | USER | — | Get the current user's payment history |
| POST | `/payments/gateway/callback` | Payment Gateway | Gateway callback data | Receive payment result and verify it with the gateway |
| POST | `/payments/gateway/ipn` | Payment Gateway | Gateway IPN data | Receive asynchronous payment notification and verify it |

**Payment rules:**
- Browser redirects must never activate a subscription directly.
- Callback and IPN results must be verified with the gateway.
- Both payment notification routes use the same payment-result processing flow.
- Repeated notifications must not process the same transaction twice.

## 5. Admin

| Method | Endpoint | Access | Request | Responsibility |
|---|---|---|---|---|
| GET | `/admin/subscriptions` | ADMIN | Optional status filter | List subscriptions |
| GET | `/admin/payments` | ADMIN | Optional status filter | List payments |

## General Rules

- All protected endpoints require `Authorization: Bearer <access_token>`.
- Roles: `USER`, `ADMIN`.
- Users can only access their own subscription, orders, and payments.
- Amounts are represented as integers in the smallest currency unit.
- Use standard HTTP status codes and a consistent error response.
- Never expose password hashes or sensitive gateway credentials.

### Error Response

All errors return the same JSON shape:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/v1/auth/register",
  "timestamp": "2026-12-06T12:00:00.000Z"
}
```

`message` may be a string or an array of strings for validation errors. 5xx responses use a generic message and must not expose internal details.

## Out of Scope — Phase 1

Invoices, refunds, coupons, trials, upgrades/downgrades, and refresh tokens.

