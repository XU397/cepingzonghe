# MODULES KNOWLEDGE BASE

## CONVENTIONS

- Module definitions must provide: `moduleId`, `displayName`, `url`, `version`, `ModuleComponent`, `getInitialPage`.
- URLs are canonical contracts with backend login response.
- Keep wrapper compatibility for legacy grade modules; avoid breaking existing route contracts.

## ANTI-PATTERNS

- Registering duplicate URLs without explicit migration intent.
- Moving module-specific reusable code into `modules/` when it belongs in `src/shared/`.
- Treating `/flow/*` behavior as legacy module behavior; flow is separate runtime.

## QUICK CHECK

- Keep `ModuleRegistry.initialize()` registration order deterministic.
- Verify fallback behavior when backend `url` has no mapping.
- For cross-cutting behavior, prefer shared adapters over legacy-page rewrites.
