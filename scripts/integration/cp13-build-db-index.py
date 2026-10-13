"""HCI-CP-13: rebuild db-persisted-index.json DIRECTLY from the database rows
(same read-back discipline as the CP-12 fix-round-1 builder: integer page_num
as-is, SHA-256 over the actual read-back bytes, SQL OCTET_LENGTH).

Credentials stay out of the repo and out of argv: the password is read from
the CP12_MYSQL_PASS env var and forwarded to the container-side mysql client
via MYSQL_PWD (docker exec --env) -- never as a `-p<pwd>` argument (r1/F7).

RUNS covers the four HCI-CP-13 re-run identities (post page-type rename +
banana registryMetadata wiring):
  banana CP13BAN01, honey CP13HNY01, bun CP13BUN01 (two-step), g4 CP13G0401.

Usage:
  CP12_MYSQL_PASS=... python scripts/integration/cp13-build-db-index.py <out.json> [exam_no ...]
"""
import base64
import hashlib
import json
import os
import subprocess
import sys

RUNS = [
    ('banana', 'te_CP13BAN_hc_mark', 'CP13BAN01', 'CP13BAN', 'cp13-banana', 'g8-banana-browning-experiment'),
    ('honey', 'te_CP13HNY_hc_mark', 'CP13HNY01', 'CP13HNY', 'cp13-honey', 'g7-honey-viscosity-experiment'),
    ('bun', 'te_CP13BUN_hc_mark', 'CP13BUN01', 'CP13BUN', 'cp13-bun', 'g7-experiment'),
    ('g4', 'te_CP13G04_hc_mark', 'CP13G0401', 'CP13G04', 'cp13-g4', 'g4-experiment'),
]


def mysql(sql, pwd):
    # r1/F7: pass the credential via the MYSQL_PWD environment variable instead
    # of a `-p<pwd>` command-line argument -- an argv-borne password is echoed
    # by Python tracebacks (CalledProcessError prints process.args), which is
    # exactly the r0 disclosure event recorded in the report §8.
    proc = subprocess.run(
        ['docker', 'exec', '--env', 'MYSQL_PWD', 'hci-xspj-xs01-mysql',
         'mysql', '-uroot', 'appraisal', '-N', '-B', '-e', sql],
        capture_output=True, text=True, check=True,
        env={**os.environ, 'MYSQL_PWD': pwd})
    return proc.stdout


def dotted(page_num):
    major, minor = divmod(int(page_num), 100)
    return '%d.%02d' % (major, minor)


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    out_file = sys.argv[1]
    only_exams = set(sys.argv[2:])
    pwd = os.environ.get('CP12_MYSQL_PASS')
    if not pwd:
        print('CP12_MYSQL_PASS env var is required')
        return 2
    index = []
    total = 0
    for run, table, exam, batch, flow, subm in RUNS:
        if only_exams and exam not in only_exams:
            continue
        sql = ("select page_num, octet_length(mark), replace(to_base64(mark), char(10), '') "
               "from `%s` where exam_no='%s' order by page_num" % (table, exam))
        raw = mysql(sql, pwd)
        pages = []
        for line in raw.splitlines():
            parts = line.split('\t')
            if len(parts) != 3:
                continue
            page_num, octet_len, b64 = parts
            mark_bytes = base64.b64decode(b64)
            mark = json.loads(mark_bytes.decode('utf-8'))
            sha = hashlib.sha256(mark_bytes).hexdigest()
            pages.append({
                'pageNumber': dotted(page_num),
                'pageNumColumn': int(page_num),
                'pageDesc': mark.get('pageDesc'),
                'ops': len(mark.get('operationList') or []),
                'answers': len(mark.get('answerList') or []),
                'markSha256': sha,
                'markOctetLength': int(octet_len),
                'location': '%s where exam_no=%s and page_num=%s' % (table, exam, page_num),
            })
            total += 1
        if not pages:
            print('NOTE: no rows for %s (%s) -- skipped' % (run, exam))
            continue
        index.append({
            'run': run, 'examNo': exam, 'batchCode': batch, 'flowId': flow,
            'submoduleId': subm, 'dbTable': table, 'pages': pages,
        })
    with open(out_file, 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print('index written: %d runs, %d rows -> %s' % (len(index), total, out_file))
    return 0


if __name__ == '__main__':
    sys.exit(main())
