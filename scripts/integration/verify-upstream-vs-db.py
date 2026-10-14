"""HCI-CP-12 upstream vs DB semantic verification (fix round 1, F4).

Compares browser-captured upstream saveHcMark payloads against persisted
te_<batch>_hc_mark rows with the XS-01 recipe semantics:

- upstream bytes != DB bytes is expected (xspj normalizeMarkFlowContext
  unwraps the flow_context payload string -> object, reorders keys, and
  fastjson drops explicit nulls);
- the ONLY cross-type normalizations applied are the two whitelisted
  flow_context paths documented in XS-01/CP-12. Every other field
  (pageDesc, beginTime, endTime, imgList, operation.time, answers, any
  operation value that is not flow_context) must compare equal after the
  null-drop canon (missing key == explicit null, recorded in the CP-12
  report for BE-03/08);
- fail-closed: empty upstream capture, empty DB rows, or DB pages without
  an upstream submission are verification FAILURES, not successes.

Exit codes: 0 = all pages semantic-equal; 1 = comparison failures;
2 = fail-closed input error.

--self-test runs the reviewer's five negative controls (pageDesc tamper,
beginTime tamper, imgList tamper, operation.time tamper, "true"-vs-true
cross-type) plus the empty-capture guard against an embedded fixture and
exits 0 only if every tamper is detected and the untampered pair passes.
"""
import copy
import json
import sys

EXIT_OK = 0
EXIT_FAIL = 1
EXIT_INPUT = 2


def canon(v):
    """Canonical form: sort keys, drop explicit nulls.

    fastjson (xspj persistence stack) does not serialize null values by
    default, so an explicit `"key": null` upstream becomes an absent key in
    the DB row. Treating missing == null is the semantic-equality rule for
    this verification (recorded in the CP-12 report, relevant for BE-03/08).
    NOTE: this canon does NOT parse strings as JSON -- cross-type
    normalization is restricted to the flow_context whitelist below.
    """
    if isinstance(v, dict):
        return {k: canon(v[k]) for k in sorted(v) if v[k] is not None}
    if isinstance(v, list):
        return [canon(x) for x in v]
    return v


def parse_flow_context(value):
    """Whitelisted flow_context normalization: JSON string -> object.

    Only used for (a) operation value of eventType == 'flow_context' and
    (b) START_PAGE value.metadata.flow_context. Any other string stays a
    string so that "true" vs true style cross-type tampering is detected.
    """
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return value
    return value


def normalize_op_value(event_type, value):
    """Apply ONLY the whitelisted flow_context normalizations to an op value."""
    c = canon(value)
    if event_type == 'flow_context':
        c = canon(parse_flow_context(c))
    elif event_type == 'START_PAGE' and isinstance(c, dict):
        md = c.get('metadata')
        if isinstance(md, dict) and 'flow_context' in md:
            md = dict(md)
            md['flow_context'] = canon(parse_flow_context(md['flow_context']))
            c = dict(c)
            c['metadata'] = md
    return c


def values_equal(a, b):
    """Type-strict recursive equality: bool and number never compare equal
    across types (Python's ``1 == True`` / ``0 == False`` pitfall -- review
    round 2 R2). bool checks MUST precede numeric/dict/list handling."""
    if isinstance(a, bool) or isinstance(b, bool):
        return isinstance(a, bool) and isinstance(b, bool) and a is b
    if isinstance(a, dict) and isinstance(b, dict):
        keys = set(a) | set(b)
        return all(k in a and k in b and values_equal(a[k], b[k]) for k in keys)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(values_equal(x, y) for x, y in zip(a, b))
    if isinstance(a, (dict, list)) or isinstance(b, (dict, list)):
        return False
    return a == b


def compare_obj(u, d, ctx, problems):
    """Compare two canonicalized containers field-by-field over the key union."""
    if not (isinstance(u, dict) and isinstance(d, dict)):
        if not values_equal(u, d):
            problems.append('%s: %r vs %r' % (ctx, u, d))
        return
    for k in sorted(set(list(u.keys()) + list(d.keys()))):
        if k not in u:
            problems.append('%s.%s missing upstream (db=%r)' % (ctx, k, d[k]))
        elif k not in d:
            problems.append('%s.%s missing in db (upstream=%r)' % (ctx, k, u[k]))
        elif not values_equal(u[k], d[k]):
            problems.append('%s.%s %r vs %r' % (ctx, k, u[k], d[k]))


def compare_page(upstream_mark, db_mark, report):
    problems = []
    # top-level MarkObject structure minus the two collections compared
    # entry-by-entry below (those need the flow_context whitelist per op)
    top_u = {k: canon(v) for k, v in upstream_mark.items() if k not in ('operationList', 'answerList')}
    top_d = {k: canon(v) for k, v in db_mark.items() if k not in ('operationList', 'answerList')}
    compare_obj(top_u, top_d, 'mark', problems)
    up_ops = upstream_mark.get('operationList') or []
    db_ops = db_mark.get('operationList') or []
    if len(up_ops) != len(db_ops):
        problems.append('op count %d vs %d' % (len(up_ops), len(db_ops)))
    for i in range(min(len(up_ops), len(db_ops))):
        u, d = up_ops[i], db_ops[i]
        # every operation field, including time (reviewer negative control F4)
        compare_obj(
            normalize_op_value(u.get('eventType'), u.get('value')),
            normalize_op_value(d.get('eventType'), d.get('value')),
            'op[%d].value (%s)' % (i, u.get('eventType')),
            problems)
        u_head = {k: canon(v) for k, v in u.items() if k != 'value'}
        d_head = {k: canon(v) for k, v in d.items() if k != 'value'}
        compare_obj(u_head, d_head, 'op[%d] (%s)' % (i, u.get('eventType')), problems)
    ua = upstream_mark.get('answerList') or []
    da = db_mark.get('answerList') or []
    if len(ua) != len(da):
        problems.append('answer count %d vs %d' % (len(ua), len(da)))
    for i in range(min(len(ua), len(da))):
        # answer value is compared as-is (string vs string); JSON-parsing it
        # here would mask cross-type tampering ("true" vs true)
        compare_obj(canon(ua[i]), canon(da[i]), 'ans[%d]' % i, problems)
    report.append((upstream_mark.get('pageNumber'), problems))


def load_upstream(upstream_file, exam_no=None):
    with open(upstream_file, encoding='utf-8') as f:
        data = json.load(f)
    if isinstance(data, str):
        data = json.loads(data)
    if exam_no:
        data = [r for r in data if r.get('examNo') == exam_no]
    if not data:
        print('FAIL-CLOSED: no upstream submissions captured in %s%s'
              % (upstream_file, ' for examNo=%s' % exam_no if exam_no else ''))
        return None
    # keep only the LAST upstream submission per pageNumber (upsert latest-wins
    # means the DB holds the final attempt; earlier same-page attempts from
    # retries or re-runs in the same browser session are not comparable)
    latest_by_page = {}
    for r in data:
        m = json.loads(r['mark'])
        latest_by_page[m['pageNumber']] = m
    return list(latest_by_page.values())


def load_db(db_file):
    with open(db_file, encoding='utf-8') as f:
        content = f.read().strip()
    if content.startswith('['):
        db_rows = json.loads(content)
    else:
        db_rows = [json.loads(line) for line in content.splitlines() if line.strip()]
    return db_rows


def main(upstream_file, db_file, exam_no=None):
    upstream = load_upstream(upstream_file, exam_no)
    if upstream is None:
        return EXIT_INPUT
    db_rows = load_db(db_file)
    if not db_rows:
        print('FAIL-CLOSED: no DB rows in %s -- empty capture over rows must not verify' % db_file)
        return EXIT_INPUT
    report = []
    db_by_page = {r['pageNumber']: r for r in db_rows}
    for u in upstream:
        d = db_by_page.get(u['pageNumber'])
        if d is None:
            report.append((u['pageNumber'], ['no db row for upstream page']))
            continue
        compare_page(u, d, report)
    upstream_pages = {u['pageNumber'] for u in upstream}
    db_only = [r['pageNumber'] for r in db_rows if r['pageNumber'] not in upstream_pages]
    for pg in db_only:
        report.append((pg, ['db-only page: upstream capture missing (fail-closed, previously EXIT0 false-success)']))
    failed = 0
    for pg, problems in sorted(report, key=lambda x: str(x[0])):
        if problems:
            failed += 1
            print('PAGE %s: FAIL' % pg)
            for p in problems[:8]:
                print('   ', p)
        else:
            print('PAGE %s: semantic-equal' % pg)
    print('RESULT: %d/%d pages semantic-equal' % (len(report) - failed, len(report)))
    return EXIT_FAIL if failed else EXIT_OK


# ---------------------------------------------------------------------------
# Self-test: reviewer's five negative controls + empty-capture guard.
# Embedded fixture mirrors the real XS-01 persistence semantics (flow_context
# string -> object + key reorder + fastjson null-drop) so the untampered pair
# must verify semantic-equal while each tamper must be detected.
# ---------------------------------------------------------------------------

def _fixture_pair():
    upstream_mark = {
        'pageNumber': '1.03',
        'pageDesc': 'Page_03_Dialogue_Question',
        'beginTime': '2026-10-11 10:00:00',
        'endTime': '2026-10-11 10:01:00',
        'imgList': ['img/dialogue.png'],
        'operationList': [
            {'code': 1, 'targetElement': 'page', 'eventType': 'page_enter',
             'value': 'intro_notice', 'time': '2026-10-11 10:00:01', 'pageId': 'p3'},
            {'code': 2, 'targetElement': 'flow_context', 'eventType': 'flow_context',
             'value': json.dumps({'submoduleId': 'g7-honey', 'stepIndex': 0,
                                  'pageId': 'p3', 'moduleName': 'honey', 'flowId': 'F1'}),
             'time': '2026-10-11 10:00:01', 'pageId': 'p3'},
            {'code': 3, 'targetElement': 'q1_opt_a', 'eventType': 'CHECKBOX_TOGGLE',
             'value': {'option_id': 'a', 'value_after': ['a'], 'value_before': None},
             'time': '2026-10-11 10:00:30', 'pageId': 'p3'},
        ],
        'answerList': [
            {'code': 1, 'targetElement': 'q1', 'value': 'true'},
        ],
    }
    db_mark = {
        'pageNumber': '1.03',
        'pageDesc': 'Page_03_Dialogue_Question',
        'beginTime': '2026-10-11 10:00:00',
        'endTime': '2026-10-11 10:01:00',
        'imgList': ['img/dialogue.png'],
        'operationList': [
            {'eventType': 'page_enter', 'value': 'intro_notice', 'targetElement': 'page',
             'code': 1, 'time': '2026-10-11 10:00:01', 'pageId': 'p3'},
            {'eventType': 'flow_context',
             # xspj normalizeMarkFlowContext: string unwrapped to object, keys sorted
             'value': {'flowId': 'F1', 'moduleName': 'honey', 'pageId': 'p3',
                       'stepIndex': 0, 'submoduleId': 'g7-honey'},
             'targetElement': 'flow_context', 'code': 2,
             'time': '2026-10-11 10:00:01', 'pageId': 'p3'},
            {'eventType': 'CHECKBOX_TOGGLE',
             # fastjson drops the explicit null value_before
             'value': {'option_id': 'a', 'value_after': ['a']},
             'targetElement': 'q1_opt_a', 'code': 3,
             'time': '2026-10-11 10:00:30', 'pageId': 'p3'},
        ],
        'answerList': [
            {'targetElement': 'q1', 'value': 'true', 'code': 1},
        ],
    }
    return upstream_mark, db_mark


def _detect(db_mark, upstream_mark):
    report = []
    compare_page(upstream_mark, db_mark, report)
    return [p for _, problems in report for p in problems]


def _type_probe():
    """values_equal must discriminate bool from number in both directions and
    inside nested containers, while keeping same-type equalities true."""
    cases_unequal = [
        (1, True), (True, 1), (0, False), (False, 0), (2, True),
        ({'code': 1}, {'code': True}), ([0, 1], [False, 1]),
        ({'v': {'code': 0}}, {'v': {'code': False}}),
    ]
    cases_equal = [
        (1, 1), (True, True), (False, False), (0, 0),
        ({'code': 1}, {'code': 1}), ([0, 1], [0, 1]),
    ]
    ok = all(not values_equal(a, b) for a, b in cases_unequal)
    ok = ok and all(values_equal(a, b) for a, b in cases_equal)
    return ok


def self_test():
    upstream_mark, db_mark = _fixture_pair()
    failures = []

    problems = _detect(db_mark, copy.deepcopy(upstream_mark))
    if problems:
        failures.append('untampered pair must verify equal, got: %s' % problems)

    def tampered(name, mutate):
        up = copy.deepcopy(upstream_mark)
        mutate(up)
        probs = _detect(db_mark, up)
        if not probs:
            failures.append('negative control NOT detected: %s' % name)

    tampered('pageDesc modified', lambda u: u.__setitem__('pageDesc', 'Page_99_Tampered'))
    tampered('beginTime modified', lambda u: u.__setitem__('beginTime', '2026-10-11 09:00:00'))
    tampered('imgList item added', lambda u: u.__setitem__('imgList', ['img/dialogue.png', 'img/x.png']))

    def _tamper_time(u):
        u['operationList'][2]['time'] = '2026-10-11 10:09:99'
    tampered('operation.time modified', _tamper_time)

    def _tamper_answer_cross_type(u):
        u['answerList'][0]['value'] = True  # boolean true vs DB string "true"
    tampered('answer "true" vs true cross-type', _tamper_answer_cross_type)

    def _tamper_op_value_cross_type(u):
        u['operationList'][2]['value'] = json.dumps({'option_id': 'a', 'value_after': ['a']})
    tampered('non-flow_context op value string vs object', _tamper_op_value_cross_type)

    # R2 (review round 2): bool/number cross-type must NOT compare equal
    # (Python 1 == True / 0 == False pitfall)
    def _tamper_op_code_bool(u):
        u['operationList'][0]['code'] = True  # bool vs DB int 1
    tampered('operation.code 1 vs true', _tamper_op_code_bool)

    if not _type_probe():
        failures.append('values_equal type discrimination failed (0<->False or 1<->true treated equal)')

    # empty upstream capture must fail closed (previously EXIT0 false-success
    # when 14 DB rows existed but the capture array was empty)
    if not _empty_capture_exit_probe():
        failures.append('empty upstream capture did not fail closed (expected EXIT_INPUT)')

    if failures:
        print('SELF-TEST FAIL:')
        for f in failures:
            print('  -', f)
        return EXIT_FAIL
    print('SELF-TEST PASS: negative controls detected (pageDesc/beginTime/imgList/operation.time/'
          'cross-type "true"/code 1<->true bool-number), values_equal type probe (0<->False) passed, '
          'untampered pair semantic-equal, empty capture fails closed')
    return EXIT_OK


def _empty_capture_exit_probe():
    """The empty-capture path is exercised through main(); keep the probe honest
    by writing a temp file with an empty capture array and asserting EXIT_INPUT."""
    import os
    import tempfile
    with tempfile.TemporaryDirectory() as td:
        up = os.path.join(td, 'empty-upstream.json')
        with open(up, 'w', encoding='utf-8') as f:
            f.write('[]')
        db = os.path.join(td, 'db.json')
        with open(db, 'w', encoding='utf-8') as f:
            json.dump([_fixture_pair()[1]], f, ensure_ascii=False)
        devnull = open(os.devnull, 'w')
        old = sys.stdout
        sys.stdout = devnull
        try:
            code = main(up, db)
        finally:
            sys.stdout = old
            devnull.close()
        return code == EXIT_INPUT


if __name__ == '__main__':
    if len(sys.argv) >= 2 and sys.argv[1] == '--self-test':
        sys.exit(self_test())
    if len(sys.argv) < 3:
        print('usage: verify-upstream-vs-db.py <upstream.json> <db-rows.json> [exam_no]')
        print('       verify-upstream-vs-db.py --self-test')
        sys.exit(EXIT_INPUT)
    sys.exit(main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None))
