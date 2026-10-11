import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { sha256SyncUtf8 } from '../sha256Sync';

/**
 * 同步 sha256 与 node:crypto 逐字节一致锚定（HCI-CP-08）。
 * 覆盖：ASCII、中文（UTF-8 多字节）、emoji（代理对）、长输入（跨块）、
 * 空串、恰好块边界（55/56/64 字节邻域）。
 */
const nodeSha256 = (value: string) =>
  createHash('sha256').update(value, 'utf8').digest('hex');

const CASES: Array<[string, string]> = [
  ['empty', ''],
  ['ascii', 'abc'],
  ['ascii long', 'a'.repeat(200)],
  ['chinese', '问题1：根据对话，请写出小明接下来要探究的科学问题。'],
  ['chinese mixed', 'route_1 里程 7.9km'],
  ['surrogate pair', '🚄火车购票'],
  ['52 bytes', 'x'.repeat(52)],
  ['55 bytes', 'x'.repeat(55)],
  ['56 bytes', 'x'.repeat(56)],
  ['63 bytes', 'x'.repeat(63)],
  ['64 bytes', 'x'.repeat(64)],
  ['65 bytes', 'x'.repeat(65)],
  ['multi block', JSON.stringify({ a: 1, b: '中'.repeat(300), c: [1, 2, 3] })],
];

describe('sha256SyncUtf8（与 node:crypto 一致锚定）', () => {
  it.each(CASES)('%s 与 node:crypto 输出一致', (_name, value) => {
    expect(sha256SyncUtf8(value)).toBe(nodeSha256(value));
  });

  it('已知向量（FIPS 180-4 附录 B.1 前两条）', () => {
    expect(sha256SyncUtf8('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(sha256SyncUtf8(''.padEnd(0, ''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    );
  });

  it('输出为 64 位十六进制字符串', () => {
    expect(sha256SyncUtf8('火车购票')).toMatch(/^[0-9a-f]{64}$/);
  });
});
