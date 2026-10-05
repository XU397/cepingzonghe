# GRADE-4 LEGACY MODULE KNOWLEDGE BASE

## CONVENTIONS

- Keep route and resume behavior stable for backend URL contracts.
- Favor incremental extraction to shared helpers rather than broad rewrites.
- Maintain existing page ordering semantics unless explicitly migrated.

## ANTI-PATTERNS

- Breaking `getInitialPage` compatibility.
- Forking shared submission conventions locally.
- Refactoring across unrelated pages during targeted bugfixes.

## QUICK CHECK

- Confirm page resume still lands on expected grade-4 page IDs.
- Keep legacy route URL and module definition fields backward compatible.
- Use shared submission/timer utilities before adding new local helpers.
