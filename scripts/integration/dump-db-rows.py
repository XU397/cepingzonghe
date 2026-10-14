"""HCI-CP-12 DB row dump: read persisted marks back from the isolated MySQL
container and write them as a JSON array of full mark objects.

Credentials NEVER go into the repo and never into argv: the MySQL password is
read from the CP12_MYSQL_PASS environment variable (container env holds the
same value) and forwarded to the container-side mysql client via MYSQL_PWD
(docker exec --env) -- never as a `-p<pwd>` argument (HCI-CP-14 hygiene fix,
mirroring the CP-13 r1/F7 form of cp13-build-db-index.py; an argv-borne
password is echoed by Python tracebacks on CalledProcessError).

Usage:
  CP12_MYSQL_PASS=... python scripts/integration/dump-db-rows.py <table> <exam_no> <out.json>
"""
import base64
import json
import os
import subprocess
import sys


def main():
    if len(sys.argv) != 4:
        print(__doc__)
        return 2
    table, exam_no, out_file = sys.argv[1], sys.argv[2], sys.argv[3]
    pwd = os.environ.get('CP12_MYSQL_PASS')
    if not pwd:
        print('CP12_MYSQL_PASS env var is required (credentials stay out of the repo)')
        return 2
    sql = ("select replace(to_base64(mark), char(10), '') from `%s` where exam_no='%s' order by page_num"
           % (table, exam_no))
    # HCI-CP-14: MYSQL_PWD env channel instead of `-p<pwd>` argv (zero-argv
    # credential discipline; same transport as cp13-build-db-index.py r1/F7).
    proc = subprocess.run(
        ['docker', 'exec', '--env', 'MYSQL_PWD', 'hci-xspj-xs01-mysql',
         'mysql', '-uroot', 'appraisal', '-N', '-B', '-e', sql],
        capture_output=True, text=True, check=True,
        env={**os.environ, 'MYSQL_PWD': pwd})
    rows = []
    for line in proc.stdout.splitlines():
        line = line.strip()
        if not line:
            continue
        rows.append(json.loads(base64.b64decode(line).decode('utf-8')))
    with open(out_file, 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    print('dumped %d rows from %s (exam_no=%s) -> %s' % (len(rows), table, exam_no, out_file))
    return 0


if __name__ == '__main__':
    sys.exit(main())
