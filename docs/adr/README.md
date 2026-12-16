# Architecture decision records

Short notes on why SyncFlow is built the way it is. Each record states the context, the decision and what it costs. A new decision gets the next number; a reversed one is marked superseded, not deleted.

| # | Decision |
| --- | --- |
| [0001](0001-postgresql-and-prisma.md) | PostgreSQL with Prisma |
| [0002](0002-cookie-sessions.md) | Cookie sessions with rotating refresh tokens |
| [0003](0003-modular-monolith.md) | A modular monolith, not microservices |
| [0004](0004-hashed-share-links.md) | Supervisor links as hashed bearer tokens |
| [0005](0005-user-scoped-personal-data.md) | Personal learning data is scoped to the user, not the organization |
| [0006](0006-api-inside-nextjs.md) | The API moves into the Next.js app |
