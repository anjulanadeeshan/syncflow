# 0003. A modular monolith, not microservices

**Status:** accepted

## Context
One developer, one database, and features that share transactions (for example, completing a task updates progress, activity and the dashboard).

## Decision
Build one NestJS application with a module per feature. Controllers stay thin, services own business rules, and modules talk through services, not through each other's tables.

## Consequences
- One deployment, one place to debug, and transactions across features are trivial.
- Module boundaries are kept by convention and review, not by the network, so they need discipline.
- A module can be extracted later if measured load or team size justifies it.
