# 0001. PostgreSQL with Prisma

**Status:** accepted

## Context
The data is relational: projects have members, tasks, labels, comments and milestones, and tasks move between columns. Several operations must be atomic (moving a card, creating a project from a template). Search over task titles is needed from the start.

## Decision
Use PostgreSQL through Prisma migrations. Use composite keys such as `(id, organizationId)` so a child row can never point at another tenant's parent, `pg_trgm` indexes for search, and transactions for multi-step writes.

## Consequences
- Constraints and joins do real work, so bugs show up as database errors instead of silent bad data.
- Prisma gives typed queries and versioned migrations. Its generated migrations sometimes include unrelated `DROP DEFAULT` lines that are removed by hand.
- A remote database adds latency to every query. Development uses a local Docker Postgres, and hot reads use `relationLoadStrategy: 'join'` to cut round trips.
