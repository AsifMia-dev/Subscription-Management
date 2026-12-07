# Subscription Service - PRD

**Version:** 1.0 (lean)
**Reference:** `subscription-features.md` (the full feature list; this PRD only selects from it)

---

## 1. Overview

A backend service where users subscribe to a plan, pay through a payment gateway, and get access for the length of the plan. When the period ends, the subscription expires unless it is renewed. Other services can ask what a user is entitled to.

The purpose is to build and learn a correct subscription cycle with a real payment integration.

## 2. Goals

- A user can subscribe, pay, and become active only after a verified payment.
- A subscription can be renewed, cancelled, and expires on time.
- Payments are safe: no double activation, no activation from an unverified redirect.

## 3. Non-Goals (Phase 1)

- OAuth 2.0 or social login, refresh tokens
- Coupons, refunds, trials, upgrades or downgrades, invoices
- Analytics, support tickets, GDPR tooling, fraud detection
- Multiple gateways, usage-based pricing, tax
- A frontend

## 4. Users

| Role | Needs |
|------|-------|
| USER | Register, view plans, subscribe and pay, see own subscription, renew, cancel |
| ADMIN | Manage plans, view subscriptions and payments |

## 5. Scope

### In scope (Phase 1)

| Area | What is included | Feature list ref |
|------|------------------|------------------|
| Auth | Email and password, one access token (JWT), roles USER and ADMIN | Admin / security basics |
| Plans | BASIC, STANDARD, PREMIUM with price, billing cycle (monthly, yearly), feature limits | §1 |
| Subscription records | User-to-subscription mapping, start and end dates, order history | §2 |
| Lifecycle | Activation after payment, renewal, end-of-period cancellation, expiry | §3 |
| Payment | One gateway, checkout, verified webhook, payment history | §8, §9 (history only) |
| Entitlements | Endpoint returning current plan and limits | §1 (feature flags) |
| Admin | Create and edit plans, list subscriptions and payments | §14 (basics) |

### Next (after Phase 1 works)

Grace period and renewal reminders, email notifications, admin suspend, trials, coupons, refunds, upgrades and downgrades, invoices. Everything else stays in the feature list.

## 6. Core Flow

```
Register → Pick plan → Pay at gateway → Verified payment → ACTIVE
        → Renew before end date → period extended
        → Cancel → access until end date → EXPIRED
        → Not renewed → EXPIRED
```

1. User picks a plan. The system creates an order and a payment and returns the gateway checkout URL.
2. User pays at the gateway.
3. The gateway notifies the system by webhook. The system verifies it.
4. On verified success the subscription becomes ACTIVE with a start and end date.
5. Near or at the end date the user renews (a new order and payment). A successful renewal extends the end date by one cycle.
6. Cancelling stops renewal. Access continues until the end date, then the subscription is EXPIRED.

## 7. Subscription Statuses

`ACTIVE` → `CANCELLED` (access until end date) → `EXPIRED`
`ACTIVE` → `EXPIRED` (not renewed)

Later: `PAST_DUE`, `SUSPENDED`, `TRIAL`.

## 8. Business Rules

1. A user has at most one live subscription (ACTIVE or CANCELLED before its end date).
2. Only a verified webhook (or a status check with the gateway) activates a subscription. The browser redirect never does.
3. Each gateway transaction is processed once. A repeated webhook changes nothing.
4. The gateway's payment status is the source of truth, even if the order has expired.
5. Money is stored as integers in the smallest currency unit.
6. Orders and payments are not edited after reaching a final state.
7. Renewal extends from the previous end date, not from the payment date.
8. Cancelling does not refund in Phase 1.

## 9. Authentication (Minimal)

- Register and login with email and password. Passwords are hashed.
- Login returns one access token (JWT) with a fixed expiry **(Proposed: 1 day)**. When it expires, the user logs in again.
- Roles `USER` and `ADMIN` are checked on protected routes.
- A user can only see their own subscriptions and payments.

## 10. Acceptance Criteria

- A user can register, log in, subscribe, pay in the gateway sandbox, and see an ACTIVE subscription.
- Returning from the gateway without a verified payment activates nothing.
- Sending the same webhook twice results in one activation.
- A failed or abandoned payment never creates an active subscription.
- A successful renewal extends the end date by one cycle.
- Cancelling keeps access until the end date, then the subscription is EXPIRED.
- A user with an expired or no subscription gets no entitlements.
- A USER cannot call admin endpoints.

## 11. Assumptions and Open Decisions

| Item | Status |
|------|--------|
| Payment gateway | Open. Needs a free sandbox. Check availability for Bangladesh before choosing. |
| ORM | Open (TypeORM or Prisma) |
| Currency | **Proposed:** BDT |
| Unpaid order expiry | **Proposed:** 30 minutes |
| Renewal style | Follows the gateway: payment link or automatic charge |

## 12. Related Documents

- `subscription-features.md`: full feature list (reference, not a build list)
- `architecture.md`: structure and flows (optional reading for now)