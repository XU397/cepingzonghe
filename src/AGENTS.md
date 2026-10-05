# SRC KNOWLEDGE BASE

## CONVENTIONS

- Use aliases from `vite.config` (`@`, `@app`, `@flows`, `@modules`, `@submodules`, `@shared`).
- Keep cross-cutting logic in `shared`; keep module-specific logic local to that module/submodule.
- Maintain submission invariants via shared hooks/services, not per-page ad-hoc implementations.

## ANTI-PATTERNS

- Importing module internals across module boundaries.
- Direct backend submission calls from pages/submodules.
- Re-implementing flow/page-number encoding where `pageMapping` helpers already exist.
