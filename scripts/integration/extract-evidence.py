"""HCI-CP-12 evidence extractor: summarize boundary event chains from persisted rows.

Reads a DB rows JSON array (as dumped via base64) and prints, per page, the
operation event-type sequence plus focused details for boundary families:
text focus/change/blur finalization, selection change/cancel, experiment
set/execute/reset snapshots, drag outcomes, submit attempts.
"""
import json
import sys


def brief(op):
    et = op.get('eventType')
    v = op.get('value')
    if v is None:
        v = {}
    if isinstance(v, (str, bool, int, float)):
        v = {'value': v}
    elif isinstance(v, list):
        v = {'value': v}
    md = v.get('metadata') or {}
    if et == 'TEXT_CHANGE':
        return 'TEXT_CHANGE +%s chars -> %r' % (v.get('char_delta'), (v.get('value_after') if v.get('value_after') is not None else '<blur-deferred>'))
    if et == 'TEXT_BLUR':
        return 'TEXT_BLUR final=%r' % (v.get('value_after') or v.get('value'))
    if et in ('SELECT_ANSWER', 'CHECKBOX_TOGGLE'):
        return '%s %s %r->%r' % (et, v.get('option_id'), v.get('value_before'), v.get('value_after'))
    if et == 'SET_PARAM':
        return 'SET_PARAM %s %r->%r' % (v.get('param_id'), v.get('value_before'), v.get('value_after'))
    if et == 'EXECUTE_EXP':
        return 'EXECUTE_EXP run=%s params=%r result=%r reset=%s' % (
            (md.get('run_seq') or v.get('run_seq')),
            (md.get('param_snapshot') or v.get('param_snapshot')),
            (md.get('result_snapshot') or v.get('result_snapshot')) and '<present>', md.get('reset_count'))
    if et == 'RESET_EXP':
        return 'RESET_EXP reset=%s' % md.get('reset_count')
    if et == 'SUBMIT_ATTEMPT':
        return 'SUBMIT_ATTEMPT validation=%s actor=%s attempt_id=%s' % (
            v.get('validation_status'), md.get('actor'), v.get('submit_attempt_id'))
    if et == 'TIMER_COMPLETE':
        return 'TIMER_COMPLETE actor=%s' % md.get('actor')
    if et in ('DRAG_START', 'DRAG_END'):
        # drag_outcome is the actual contract field (complete / cancel /
        # outside_target); DRAG_END carries it, DRAG_START does not. Show
        # whether placements changed so cancel (answer unchanged) is
        # distinguishable from complete (answer mutated) at a glance.
        outcome = v.get('drag_outcome') or v.get('outcome') or v.get('close_reason') or ''
        if et == 'DRAG_END':
            vb, va = v.get('value_before'), v.get('value_after')
            if vb is not None and va is not None:
                changed = 'changed' if vb != va else 'unchanged'
            else:
                # cancel/close paths omit value_after (fastjson also drops
                # explicit nulls): no recorded delta == answer unchanged
                changed = 'no-delta'
            return 'DRAG_END %s outcome=%s placements=%s' % (v.get('drag_id'), outcome, changed)
        return 'DRAG_START %s' % v.get('drag_id')
    if et == 'flow_context':
        return 'flow_context'
    if et in ('OPEN_MODAL', 'CLOSE_MODAL', 'CONTENT_ACTIVATE', 'CONTENT_EXPOSE', 'CHAT_SCROLL'):
        return et
    return '%s %s' % (et, json.dumps({k: v[k] for k in sorted(v) if k != 'metadata' and v[k] is not None}, ensure_ascii=False)[:120])


def main(db_file, out_file=None):
    with open(db_file, encoding='utf-8') as f:
        rows = json.load(f)
    lines = []
    for row in rows:
        lines.append('== page %s %s ==' % (row['pageNumber'], row.get('pageDesc')))
        for i, op in enumerate(row['operationList']):
            lines.append('  [%02d] %s | target=%s' % (op.get('code', i), brief(op), op.get('targetElement')))
        for a in row.get('answerList') or []:
            val = a.get('value')
            if isinstance(val, str):
                try:
                    val = json.loads(val)
                except ValueError:
                    pass
            lines.append('  ANSWER code=%s target=%s value=%r' % (a.get('code'), a.get('targetElement'), val))
        fc = None
        for op in row['operationList']:
            if op.get('eventType') == 'START_PAGE':
                fc = (op.get('value') or {}).get('metadata', {}).get('flow_context')
        lines.append('  START_PAGE.flow_context=%r' % fc)
    text = '\n'.join(lines)
    print(text[:8000])
    if out_file:
        with open(out_file, 'w', encoding='utf-8') as f:
            f.write(text)
        print('...written to %s (%d lines)' % (out_file, len(lines)))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
