# G7 TRACKING MODULE KNOWLEDGE BASE

## CONVENTIONS

- Prefer shared submission contracts (`usePageSubmission`) over local fetch wiring.
- Keep page-level behavior isolated in `pages/`; push reusable logic into `hooks/` or `utils/`.
- Maintain compatibility with module resume behavior (`getInitialPage` + page mapping).

## ANTI-PATTERNS

- Direct `/stu/saveHcMark` calls.
- Bypassing unified operation/answer normalization.
- Changing page numbering format away from composite flow-compatible conventions.

## QUICK CHECK

- Validate `useDataLogger` submit path still goes through shared services.
- Keep page mapping stable when changing page IDs or sequence.
- Re-run submission format tests after payload-shape changes.
