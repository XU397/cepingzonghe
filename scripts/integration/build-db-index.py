"""HCI-CP-12 fix round 1 (F2): rebuild db-persisted-index.json DIRECTLY from
the database rows. The round-1 index had three defects called out by review:

1. page numbers mis-derived via float x100 (1.13 -> 112, 2.01 -> 200 binary
   truncation) -- now the INTEGER page_num column value is read as-is and the
   dotted pageNumber is derived with integer divmod;
2. no real mark SHA -- now SHA-256 over the actual bytes read back from the
   mark column (base64 transport, utf-8 decoded);
3. markBytes was the length of a python re-serialization, not the stored size
   -- now the SQL OCTET_LENGTH(mark) is used.

Credentials stay out of the repo and out of argv: the password is read from
the CP12_MYSQL_PASS env var and forwarded to the container-side mysql client
via MYSQL_PWD (docker exec --env) -- never as a `-p<pwd>` argument
(HCI-CP-14 hygiene fix, mirroring the CP-13 r1/F7 form of
cp13-build-db-index.py).

Usage:
  CP12_MYSQL_PASS=... python scripts/integration/build-db-index.py <out.json> [exam_no ...]
  (no exam filter = every run known to the seed files, round 1 + fix round)
"""
import base64
import hashlib
import json
import os
import subprocess
import sys

# run -> (table, examNo, batchCode, flowId, submoduleId) for the persisted rows
RUNS = [
    # round 1 baseline (66 rows, untouched controls)
    ('banana', 'te_CP12BAN_hc_mark', 'CP12BAN01', 'CP12BAN', 'cp12-banana', 'g8-banana-browning-experiment'),
    ('honey', 'te_CP12HNY_hc_mark', 'CP12HNY01', 'CP12HNY', 'cp12-honey', 'g7-honey-viscosity-experiment'),
    ('bun', 'te_CP12BUN_hc_mark', 'CP12BUN01', 'CP12BUN', 'cp12-bun', 'g7-experiment'),
    ('g4', 'te_CP12G04_hc_mark', 'CP12G0401', 'CP12G04', 'cp12-g4', 'g4-experiment'),
    ('buntimer', 'te_CP12BUN2_hc_mark', 'CP12BUN02', 'CP12BUN2', 'cp12-bun-timer', 'g7-experiment'),
    # fix round 1 re-runs (fresh identities, round-1 tables kept as controls)
    ('honey-r2', 'te_CP12HNY2_hc_mark', 'CP12HNY02', 'CP12HNY2', 'cp12-honey', 'g7-honey-viscosity-experiment'),
    ('g4-cancel', 'te_CP12G042_hc_mark', 'CP12G0402', 'CP12G042', 'cp12-g4', 'g4-experiment'),
    ('session-evidence', 'te_CP12BUN3_hc_mark', 'CP12BUN03', 'CP12BUN3', 'cp12-bun', 'g7-experiment'),
]


def mysql(sql, pwd):
    # HCI-CP-14: MYSQL_PWD env channel instead of `-p<pwd>` argv (zero-argv
    # credential discipline; same transport as cp13-build-db-index.py r1/F7).
    proc = subprocess.run(
        ['docker', 'exec', '--env', 'MYSQL_PWD', 'hci-xspj-xs01-mysql',
         'mysql', '-uroot', 'appraisal', '-N', '-B', '-e', sql],
        capture_output=True, text=True, check=True,
        env={**os.environ, 'MYSQL_PWD': pwd})
    return proc.stdout


def dotted(page_num):
    """page_num column is an INTEGER (101 -> '1.01'). Integer divmod only --
    float arithmetic truncates (1.13*100 -> 112): the round-1 defect."""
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
        # read every row back: integer page_num, true OCTET_LENGTH, base64 mark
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
                'pageNumColumn': int(page_num),  # as-is DB column value
                'pageDesc': mark.get('pageDesc'),
                'ops': len(mark.get('operationList') or []),
                'answers': len(mark.get('answerList') or []),
                'markSha256': sha,               # SHA-256 of the actual read-back bytes
                'markOctetLength': int(octet_len),  # SQL OCTET_LENGTH, not re-serialized size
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
