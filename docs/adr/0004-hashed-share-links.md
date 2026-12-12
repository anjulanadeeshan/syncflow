# 0004. Supervisor links as hashed bearer tokens

**Status:** accepted

## Context
A student wants to show a supervisor one project's progress without making them create an account, and without exposing anything else.

## Decision
Issue a 256-bit random token, show it once, and store only its SHA-256 hash. Bind each link to one project, give it an expiry (1 to 90 days) and a revoke action, and return a fixed read-only view. Unknown, expired, revoked and malformed tokens all return the same 404. Responses are `no-store`, `noindex` and `no-referrer`, and both creating and viewing are rate limited.

## Consequences
- A database leak does not leak working links, and a lost link cannot be recovered, only replaced.
- The view cannot show comments, other projects, task titles or member emails because the endpoint never selects them.
- Anyone holding the link can view it until it expires or is revoked, which is why the page says so.
