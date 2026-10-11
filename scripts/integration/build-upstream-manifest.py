"""HCI-CP-12 fix round 1: build/extend the upstream submissions manifest from
browser-captured upstream.json files (the raw request bytes as sent).

Per page keeps the LAST upstream submission (upsert latest-wins semantics,
same as the comparator). SHA-256 and byte length are computed over the exact
mark string bytes that went on the wire.

Usage:
  python scripts/integration/build-upstream-manifest.py <out.json> \
      <run>:<examNo>:<flowId>:<dbTable>:<upstream.json> [...]
  Existing runs in the output file keep their entries (append/refresh only).
"""
import hashlib
import json
import sys


def load_upstream(path):
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    if isinstance(data, str):
        data = json.loads(data)
    return data


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    out_file = sys.argv[1]
    try:
        with open(out_file, encoding='utf-8') as f:
            manifest = json.load(f)
    except FileNotFoundError:
        manifest = []
    for spec in sys.argv[2:]:
        run, exam, flow, table, up_file = spec.split(':')
        recs = [r for r in load_upstream(up_file) if r.get('examNo') == exam]
        latest = {}
        for r in recs:
            mark = r['mark']
            latest[json.loads(mark)['pageNumber']] = mark
        pages = []
        for pg in sorted(latest, key=float):
            raw = latest[pg].encode('utf-8')  # the exact request bytes
            pages.append({
                'pageNumber': pg,
                'upstreamMarkSha256': hashlib.sha256(raw).hexdigest(),
                'upstreamBytes': len(raw),
            })
        entry = {
            'run': run, 'examNo': exam, 'flowId': flow, 'dbTable': table,
            'dbRowIdentity': '(exam_no, page_num, flow_id, submodule_id)',
            'pages': pages,
        }
        manifest = [m for m in manifest if m.get('run') != run]
        manifest.append(entry)
        print('%s: %d pages (upstream bytes hashed as sent)' % (run, len(pages)))
    with open(out_file, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print('manifest -> %s (%d runs)' % (out_file, len(manifest)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
