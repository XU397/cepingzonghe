# SHARED LAYER KNOWLEDGE BASE

## CONVENTIONS

- Shared services define canonical behavior; feature code should compose, not fork, these implementations.
- Keep `pageNumber`, `targetElement`, and event-type conventions in one place (submission + pageMapping helpers).
- Preserve backward compatibility in shared APIs used by both modules and submodules.

## ANTI-PATTERNS

- Direct per-feature API wrappers duplicating `apiClient` behavior.
- Feature-local schema variants that diverge from `schema.ts`.
- Silent retries/empty catches that hide submission integrity failures.

## QUICK CHECK

- Treat shared submission schema as contract; update tests with schema edits.
- Preserve compatibility for both legacy modules and modern submodules.
- Keep endpoint and payload helpers centralized in shared services.
