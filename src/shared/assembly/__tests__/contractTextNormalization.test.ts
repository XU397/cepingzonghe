import { describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readContractTextNormalized } from '../export/contractText';

/**
 * HCI-CP-02：合同字节读取的 EOL 归一化。
 *
 * 已冻结的 hci_common_l2_contract.v1.1.0 发布身份（contractCopies hash 与
 * bundleHash）以 LF 字节计算。Windows 下 `core.autocrlf=true` 的新 worktree
 * 会把合同文件检出为 CRLF，导致导出守卫与同步测试在新 worktree 上对同一
 * 内容算出不同 hash（非内容漂移）。归一化读取保证：LF 与 CRLF 检出读取到
 * 相同字节序列，发布身份在任何检出形态下可复现；真实内容篡改仍被拒绝。
 */

const LF_TEXT = '{\n  "contract_id": "hci-common-l2-contract",\n  "note": "line one"\n}\n';

describe('readContractTextNormalized (HCI-CP-02)', () => {
  it('reads LF and CRLF checkouts of the same content to identical bytes', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'contract-text-'));
    try {
      const lfPath = path.join(dir, 'lf.json');
      const crlfPath = path.join(dir, 'crlf.json');
      await writeFile(lfPath, LF_TEXT, 'utf8');
      await writeFile(crlfPath, LF_TEXT.replace(/\n/g, '\r\n'), 'utf8');

      const lfText = await readContractTextNormalized(lfPath);
      const crlfText = await readContractTextNormalized(crlfPath);
      expect(crlfText).toBe(lfText);
      expect(lfText).toBe(LF_TEXT);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('still rejects content tampering (normalization only folds CRLF to LF)', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'contract-text-'));
    try {
      const original = path.join(dir, 'a.json');
      const tampered = path.join(dir, 'b.json');
      await writeFile(original, LF_TEXT, 'utf8');
      await writeFile(tampered, LF_TEXT.replace('line one', 'line TWO'), 'utf8');
      const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');
      expect(digest(await readContractTextNormalized(tampered))).not.toBe(
        digest(await readContractTextNormalized(original))
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('reproduces the frozen v1.1.0 published hash from this worktree checkout', async () => {
    const text = await readContractTextNormalized(
      path.resolve(
        process.cwd(),
        'src/shared/services/submission/trace/contracts/hci_common_l2_contract.v1.1.0.json'
      )
    );
    const hash = createHash('sha256').update(text, 'utf8').digest('hex');
    // 已验收冻结的发布身份（HCI-CP-01 报告 §3）
    expect(hash).toBe('e70b13bb7bb49ca7ebba6ad537b141f76118eb2619c85a6b3aa7b78d15b5ff75');
    expect(text).not.toContain('\r\n');
  });
});
