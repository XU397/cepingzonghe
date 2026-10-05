# SUBMODULES KNOWLEDGE BASE

## CONVENTIONS

- Submodule must define: `submoduleId`, `Component`, `getInitialPage`, `getTotalSteps`, `getNavigationMode`.
- Integrate submit/log operations through shared frame/submission layer.
- Keep migration-friendly boundaries: submodule internals should not leak into legacy modules.

## ANTI-PATTERNS

- Direct network submission from submodule pages.
- Hard-coded page prefixes instead of shared mapping helpers.
- Missing lifecycle hooks for completion/timeout wiring in flow context.

## QUICK CHECK

- Ensure registry validation passes required submodule fields.
- Verify each submodule emits flow-compatible completion/timeout signals.
- Keep mapping and submission logic centralized, not duplicated per page.
