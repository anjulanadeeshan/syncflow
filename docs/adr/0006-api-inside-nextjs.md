# 0006. The API moves into the Next.js app

**Status:** accepted, in progress (see [planB.md](../../planB.md))

## Context
The web app and the NestJS API need two hosts. The free host for the API sleeps when idle, and the email provider added a third account. This is a one-person portfolio project that has to be free and easy to host.

## Decision
Move the API into Next.js route handlers, keeping the same URLs and response shapes, one module at a time. Business rules move to `apps/web/src/server`, and every route is built with one wrapper that applies CSRF, sign-in, rate limit, validation and permission checks. Rate limits are counted in Postgres. Email sending is removed.

## Consequences
- One deployment and one set of environment variables; no API that sleeps.
- Checks that NestJS applied globally now depend on every route using the wrapper.
- Server instances share no memory, so rate limiting costs one database write per limited request.
- Swagger docs are lost unless they are generated again later.
- The modular structure of [0003](0003-modular-monolith.md) stays; only the HTTP layer changes.
