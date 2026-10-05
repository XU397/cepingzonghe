# G4 EXPERIMENT SUBMODULE KNOWLEDGE BASE

## CONVENTIONS

- Keep sequencing rules in hooks/constants, not duplicated across pages.
- Route submission through shared pipeline; keep operation/answer targets normalized.
- Preserve compatibility with existing grade-4 evaluation flow and page numbering.

## ANTI-PATTERNS

- Reintroducing direct backend calls in page components.
- Cross-importing internal module code instead of shared abstractions.
- Mixing legacy and flow page-number formats in the same submit path.

## QUICK CHECK

- Confirm navigation hook still drives submission lifecycle consistently.
- Keep page constants/mapping as single source of truth.
- Re-test map/timeline interactions after state-shape changes.
