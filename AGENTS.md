# AGENTS.md

## Project

NestJS + TypeScript subscription service, Phase 1. One application (not a monorepo). App code in `src/`, unit specs beside source, e2e specs in `test/`. `README.md` is stock NestJS boilerplate. Trust `package.json` and `docs/`.

## Session start

Do this at the start of every session, in this order:

1. Read `docs/tasks.md` and find the first unchecked task.
2. Read only the sections of other docs that the task references. Do not read every doc in full.
3. Read the existing code in the modules the task touches.

## Source of truth

| Document | Use it for |
|---|---|
| `docs/tasks.md` | The ordered task list and current progress |
| `docs/product-requirements.md` | Goals, scope, business rules |
| `docs/architecture.md` | Modules, flows, status rules, build order |
| `docs/data-model.md` | Tables, fields, enums, constraints |
| `docs/api-spec.md` | Endpoints, contracts, error shape |
| `docs/subscription-features-phase1.md` | What each Phase 1 feature does |
| `docs/subscription-features.md` | Reference wishlist only. **Never build from it.** |

Phase 1 scope is defined by the PRD scope section, `architecture.md` and `tasks.md`. If two docs disagree, or a decision is missing, stop and ask before coding. Do not invent a rule.

## Commands

- Install: `npm install` (npm only)
- Database: `docker compose up -d`. Copy `.env.example` to `.env`. `DATABASE_URL` must use the same port Docker publishes (`POSTGRES_PORT`).
- Dev: `npm run start:dev`. Build: `npm run build`.
- Typecheck: `npx tsc --noEmit`
- Unit tests: `npm test` (single file: `npm test -- path/to/file.spec.ts`, single test: `npm test -- -t "name"`)
- E2E: `npm run test:e2e`
- Format: `npm run format`
- Migrations (use the npm scripts): `migration:generate -- src/database/migrations/Name`, `migration:run`, `migration:revert`, `migration:show`

## Environment Gotchas

- Run Jest only through the npm scripts. Calling `npx jest` directly fails with an ESM error.
- `npm run lint` crashes on this machine (oxlint needs AVX2). Use `npx tsc --noEmit` instead. This is not a regression.
- E2E tests use the real database from `DATABASE_URL`. Start Docker Postgres first. There is no separate test database.
- E2E builds the app from `AppModule`, so `main.ts` setup (the `api/v1` prefix, Swagger) is absent there.

## Hard Rules

- Only `BillingModule` combines orders, payments and subscriptions. Only `SubscriptionsService` changes a subscription's status.
- Money is integer minor units. IDs are UUIDs. Timestamps are UTC `timestamptz`.
- A global JWT guard protects every route. Public routes use `@Public()`. Take the user ID from the token, never from request data.
- Payment callbacks (return URL and IPN) share one path: verify with the gateway, then use a DB transaction, a payment row lock and a `PENDING` check before changing anything (`architecture.md` §8.2).
- Schema changes go through migrations only (`synchronize` is off).
- Errors keep the shape in `docs/api-spec.md`. 5xx responses stay generic.
- Never return `passwordHash`. Hash with bcrypt. Secrets live only in `.env`.
- Out of Phase 1: RabbitMQ, Redis, caching, refresh tokens, OAuth, real emails. Do not add dependencies, infrastructure or abstractions without a demonstrated need.

## Conventions

- Controllers call services, services call repositories, and only repositories touch TypeORM. Keep controllers thin and put business logic in services. Methods that run inside a transaction take an optional `EntityManager`. Other modules call a module's service, never its repository.
- Each module contains: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `entities/`, `dto/`.
- Use guards for auth, pipes for validation, filters for errors.
- TypeScript is strict with `nodenext`. Use `export type` for type-only re-exports.
- Specs: `*.spec.ts` beside source, `*.e2e-spec.ts` in `test/`.
- Prettier: single quotes, trailing commas. Do not commit `dist/`, coverage, `.env` or `*.tsbuildinfo`.

## Workflow

1. Work on one task at a time from `docs/tasks.md`.
2. Read the task and its referenced docs. Check for conflicts before coding.
3. Give a short plan (files, DB and API changes, tests, open questions) and **wait for approval** before writing implementation code.
4. Implement in small steps. Do not refactor unrelated files.
5. Verify with the relevant tests, `npx tsc --noEmit` and `npm run build`. Report failures that already existed separately.
6. Mark the task done in `docs/tasks.md` only after verification. Report briefly and stop. Do not start the next task.

## Learning Mode

The developer is learning, so explain as you go:

- In the plan, give one or two plain sentences for any new concept the task uses.
- For the status rules, payment result and renewal tasks, explain the approach in plain words first and keep the code short and readable.
- After each task, summarize in 3 to 5 lines: what changed, why, one concept worth understanding, and one thing to try by hand.
- If something is unclear, ask. Do not guess.