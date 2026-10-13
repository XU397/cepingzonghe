"""HCI-CP-14: verify that every runtime-emitted trace identifier is declared by
the task field-registry -- a faithful re-implementation of the backend
Stage1 rule (HciTraceEventNormalizer.validateRegistryIdentifiers, BE-11
worktree read-only reference) that fatals with
HCI_UNKNOWN_REGISTRY_IDENTIFIER when an event references an unknown
field_id / question_id / option_id / instance id on its page.

Why this tool exists: the cp-side task validator only checks field_id for
TEXT/ANSWER/CONTENT events, so an undeclared interactive-table field passes
the browser validator and only fails later in backend Stage1. This checker
closes that gap at the cp boundary (RED before the 1.3.1 fix, GREEN after).

Rules replicated per event (grouped by value.page_id):
  1. value.field_id present -> must be a key of registry.pages[page].fields
  2. value.question_id present -> must be a key of the same fields map
  3. value.option_id + question_id -> must be in fields[question_id].options
  4. DRAG_END(drag_outcome=complete).target_instance_id -> must be in the
     page instance set (instance_id of every declared field)
  5. SET_EXP_PARAM / EXECUTE_EXP / RESET_EXP / DRAG_START / DRAG_END
     (INSTANCE_SCOPED_EVENTS): metadata.source_instance_id required and
     must belong to the page instance set.

Usage:
  python scripts/integration/cp14-verify-registry-coverage.py \
      <field-registry.json> <mark-rows.json> [<mark-rows.json> ...]

mark-rows.json = JSON array of full mark objects (dump-db-rows.py output or
the upstream capture equivalent); each mark's operationList is checked.
Exit 0 = zero violations (GREEN); exit 1 = violations listed (RED).
"""
import json
import sys

INSTANCE_SCOPED_EVENTS = {
    'SET_EXP_PARAM', 'EXECUTE_EXP', 'RESET_EXP', 'DRAG_START', 'DRAG_END',
}


def verify(registry_path, rows_paths):
    with open(registry_path, encoding='utf-8') as f:
        registry = json.load(f)
    pages = registry['pages']

    violations = []
    stats = {'marks': 0, 'events': 0, 'pages': set(), 'legacy_ops_skipped': 0}
    for rows_path in rows_paths:
        with open(rows_path, encoding='utf-8') as f:
            rows = json.load(f)
        for mark_index, mark in enumerate(rows):
            ops = mark.get('operationList') or []
            stats['marks'] += 1
            for op in ops:
                value = op.get('value')
                # Legacy form pages (notice/questionnaire) carry no L2 page
                # identity; the backend gates them as NON_HCI before any
                # registry validation -- out of scope for this checker.
                if not isinstance(value, dict) or not value.get('page_id'):
                    stats['legacy_ops_skipped'] += 1
                    continue
                stats['events'] += 1
                event_type = op.get('eventType')
                page_id = value.get('page_id')
                stats['pages'].add(page_id)
                page = pages.get(page_id)
                if page is None:
                    violations.append(
                        ('page_id', page_id, 'unknown page in registry', rows_path, mark_index))
                    continue
                fields = page.get('fields') or {}
                instance_ids = {
                    entry.get('instance_id') for entry in fields.values()
                    if isinstance(entry, dict) and entry.get('instance_id')
                }

                field_id = value.get('field_id')
                if field_id is not None and field_id not in fields:
                    violations.append(
                        ('field_id', field_id, event_type, rows_path, mark_index))
                question_id = value.get('question_id')
                if question_id is not None and question_id not in fields:
                    violations.append(
                        ('question_id', question_id, event_type, rows_path, mark_index))
                    continue
                option_id = value.get('option_id')
                if option_id is not None and question_id is not None:
                    options = (fields.get(question_id) or {}).get('options')
                    if isinstance(options, dict) and option_id not in options:
                        violations.append(
                            ('option_id', option_id, question_id, rows_path, mark_index))
                if event_type == 'DRAG_END' and value.get('drag_outcome') == 'complete':
                    target_instance_id = value.get('target_instance_id')
                    if target_instance_id is not None and target_instance_id not in instance_ids:
                        violations.append(
                            ('target_instance_id', target_instance_id, event_type,
                             rows_path, mark_index))
                if event_type in INSTANCE_SCOPED_EVENTS:
                    source_instance_id = (value.get('metadata') or {}).get('source_instance_id')
                    if not source_instance_id:
                        violations.append(
                            ('source_instance_id', '<missing>', event_type,
                             rows_path, mark_index))
                    elif source_instance_id not in instance_ids:
                        violations.append(
                            ('source_instance_id', source_instance_id, event_type,
                             rows_path, mark_index))
    return violations, stats


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    registry_path, rows_paths = sys.argv[1], sys.argv[2:]
    violations, stats = verify(registry_path, rows_paths)
    print('registry=%s' % registry_path)
    print('marks=%d l2_events=%d distinct_l2_pages=%d legacy_ops_skipped=%d'
          % (stats['marks'], stats['events'], len(stats['pages']),
             stats['legacy_ops_skipped']))
    if violations:
        print('VIOLATIONS=%d (backend equivalent: HCI_UNKNOWN_REGISTRY_IDENTIFIER fatal)'
              % len(violations))
        for identifier_type, identifier, context, rows_path, mark_index in violations:
            print('  [%s] "%s" (%s) in %s mark#%d'
                  % (identifier_type, identifier, context, rows_path, mark_index))
        return 1
    print('VIOLATIONS=0 -- every emitted identifier is declared (GREEN)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
