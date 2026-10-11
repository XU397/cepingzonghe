"""HCI-CP-12 upstream vs DB semantic verification.

Compares browser-captured upstream saveHcMark payloads against persisted
te_<batch>_hc_mark rows with the XS-01 recipe semantics:
- upstream bytes != DB bytes is expected (normalizeMarkFlowContext reorders
  fields and unwraps flow_context string -> object);
- semantic deep equality must hold for every operation and answer entry.
"""
import json
import sys


def canon(v):
    """Canonical form: sort keys, drop explicit nulls.

    fastjson (xspj persistence stack) does not serialize null values by
    default, so an explicit `"key": null` upstream becomes an absent key in
    the DB row. Treating missing == null is the semantic-equality口径 for
    this verification (recorded in the CP-12 report, relevant for BE-03/08).
    """
    if isinstance(v, dict):
        return {k: canon(v[k]) for k in sorted(v) if v[k] is not None}
    if isinstance(v, list):
        return [canon(x) for x in v]
    return v


def canon_op_value(v):
    """Operation value canonical form.

    The flow_context operation carries its payload as a JSON string in the
    upstream mark; xspj normalizeMarkFlowContext unwraps it to an object
    (documented XS-01 behavior). Normalize both sides to objects.
    """
    c = canon(v)
    if isinstance(c, str):
        try:
            parsed = json.loads(c)
        except ValueError:
            return c
        return canon(parsed)
    return c


def norm_flow_context_value(value):
    """DB side: flow_context value is an object (normalized).
    Upstream side: value.metadata.flow_context may be object or JSON string."""
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return value
    return value


def compare_page(upstream_mark, db_mark, report):
    problems = []
    if upstream_mark['pageNumber'] != db_mark['pageNumber']:
        problems.append('pageNumber mismatch %s vs %s' % (upstream_mark['pageNumber'], db_mark['pageNumber']))
    up_ops = upstream_mark['operationList']
    db_ops = db_mark['operationList']
    if len(up_ops) != len(db_ops):
        problems.append('op count %d vs %d' % (len(up_ops), len(db_ops)))
    for i in range(min(len(up_ops), len(db_ops))):
        u, d = up_ops[i], db_ops[i]
        for k in ('code', 'eventType', 'targetElement', 'pageId'):
            if u.get(k) != d.get(k):
                problems.append('op[%d].%s %r vs %r' % (i, k, u.get(k), d.get(k)))
        uv = canon_op_value(u.get('value'))
        dv = canon_op_value(d.get('value'))
        if not isinstance(uv, dict):
            uv = {'value': uv}
        if not isinstance(dv, dict):
            dv = {'value': dv}
        if 'metadata' in uv and uv['metadata'] and 'flow_context' in uv['metadata']:
            uv['metadata'] = dict(uv['metadata'])
            uv['metadata']['flow_context'] = canon(norm_flow_context_value(uv['metadata']['flow_context']))
        if 'metadata' in dv and dv['metadata'] and 'flow_context' in dv['metadata']:
            dv['metadata'] = dict(dv['metadata'])
            dv['metadata']['flow_context'] = canon(norm_flow_context_value(dv['metadata']['flow_context']))
        if uv != dv:
            problems.append('op[%d].value mismatch (%s)' % (i, u.get('eventType')))
    ua = upstream_mark.get('answerList') or []
    da = db_mark.get('answerList') or []
    if len(ua) != len(da):
        problems.append('answer count %d vs %d' % (len(ua), len(da)))
    for i in range(min(len(ua), len(da))):
        u, d = ua[i], da[i]
        for k in ('code', 'targetElement'):
            if u.get(k) != d.get(k):
                problems.append('ans[%d].%s %r vs %r' % (i, k, u.get(k), d.get(k)))
        try:
            uv = canon(json.loads(u['value'])) if isinstance(u.get('value'), str) else canon(u.get('value'))
        except ValueError:
            uv = u.get('value')
        try:
            dv = canon(json.loads(d['value'])) if isinstance(d.get('value'), str) else canon(d.get('value'))
        except ValueError:
            dv = d.get('value')
        if uv != dv:
            problems.append('ans[%d].value mismatch (%s)' % (i, u.get('targetElement')))
    report.append((upstream_mark['pageNumber'], problems))


def main(upstream_file, db_file, exam_no=None):
    with open(upstream_file, encoding='utf-8') as f:
        data = json.load(f)
    if isinstance(data, str):
        data = json.loads(data)
    if exam_no:
        data = [r for r in data if r.get('examNo') == exam_no]
    # keep only the LAST upstream submission per pageNumber (upsert latest-wins
    # means the DB holds the final attempt; earlier same-page attempts from
    # retries or re-runs in the same browser session are not comparable)
    latest_by_page = {}
    for r in data:
        m = json.loads(r['mark'])
        latest_by_page[m['pageNumber']] = m
    upstream = list(latest_by_page.values())
    with open(db_file, encoding='utf-8') as f:
        content = f.read().strip()
    if content.startswith('['):
        db_rows = json.loads(content)
    else:
        db_rows = [json.loads(line) for line in content.splitlines() if line.strip()]
    report = []
    db_by_page = {r['pageNumber']: r for r in db_rows}
    if len(upstream) != len(db_rows):
        print('NOTE: upstream %d vs db %d rows; verifying intersection (reload may drop browser-side capture)' % (len(upstream), len(db_rows)))
    for u in upstream:
        d = db_by_page.get(u['pageNumber'])
        if d is None:
            report.append((u['pageNumber'], ['no db row for upstream page']))
            continue
        compare_page(u, d, report)
    for r in db_rows:
        if r['pageNumber'] not in {u['pageNumber'] for u in upstream}:
            print('DB-ONLY page %s (upstream capture missing, db row is evidence)' % r['pageNumber'])
    failed = 0
    for pg, problems in report:
        if problems:
            failed += 1
            print('PAGE %s: FAIL' % pg)
            for p in problems[:8]:
                print('   ', p)
        else:
            print('PAGE %s: semantic-equal' % pg)
    print('RESULT: %d/%d pages semantic-equal' % (len(report) - failed, len(report)))
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None))
