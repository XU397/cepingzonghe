# G8 DRONE IMAGING SUBMODULE KNOWLEDGE BASE

## CONVENTIONS

- Keep page transitions and numbering centralized in `mapping.ts`.
- Use shared submission APIs (`usePageSubmission`, frame context) for all submit paths.
- Respect flow context injection (`flow_context`) for auditability.

## ANTI-PATTERNS

- Side-channel submit logic outside the unified submission hook.
- Ad-hoc operation event names that bypass `EventTypes`.
- Diverging from existing snapshot-driven submission format tests.

## QUICK CHECK

- Keep `mapping.ts` authoritative for page/number translation.
- Validate snapshot tests when operation or answer fields change.
- Confirm flow-context operation is present in submit payloads.
