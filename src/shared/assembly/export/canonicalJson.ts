/**
 * 规范化 JSON 序列化：键排序、稳定字符串。
 * 合同包与 registry 的 hash 均基于本序列化结果计算，
 * 保证同内容在任意构建环境下得到相同 hash。
 *
 * HCI-CP-11 互操作修订：字符串转义对齐 backend 校验器的 Jackson 2.12 行为——
 * 除控制字符（\u + 四位大写十六进制）外，**非 BMP 字符（> U+FFFF，如 💡
 * U+1F4A1）转义为其 UTF-16 代理对 \uD83D\uDCA1**（Jackson UTF8 generator 对
 * 增补平面的实测行为；BMP 非含中文等 ASCII 原样输出不受影响）。CP 侧此前
 * 用 JSON.stringify 原样输出非 BMP 字符，导致含 💡 的 g7-experiment 产物
 * 在 backend `HciCanonicalJson` 重算 hash 时不一致被拒（HCI_ARTIFACT_HASH_
 * MISMATCH，隔离联调实证）。BMP-only 文档字节不变（七冻结模块身份不受影响）。
 */

/** Jackson 2.12 兼容字符串转义（canonicalJson/hash 唯一口径，勿改动）。 */
export function canonicalJsonQuote(value: string): string {
  let out = '"';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    const ch = value.charAt(i);
    if (ch === '"') {
      out += '\\"';
    } else if (ch === '\\') {
      out += '\\\\';
    } else if (code >= 0x20) {
      if (code >= 0xd800 && code <= 0xdfff) {
        // 代理区（高/低）：非 BMP 字符的 UTF-16 码元——原样输出会与 Jackson
        // 转义形态分叉，改为输出代理对 \uD83D\uDCA1（Jackson 2.12 行为；
        // 孤立代理同样转义，序列化永不产生非法 UTF-16 输出形态）。
        out += `\\u${code.toString(16).toUpperCase().padStart(4, '0')}`;
      } else {
        out += ch;
      }
    } else if (ch === '\b') {
      out += '\\b';
    } else if (ch === '\f') {
      out += '\\f';
    } else if (ch === '\n') {
      out += '\\n';
    } else if (ch === '\r') {
      out += '\\r';
    } else if (ch === '\t') {
      out += '\\t';
    } else {
      out += `\\u${code.toString(16).toUpperCase().padStart(4, '0')}`;
    }
  }
  return `${out}"`;
}

export function canonicalJsonStringify(value: unknown): string {
  return serializeCanonical(value);
}

function serializeCanonical(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'string') {
      return canonicalJsonQuote(value);
    }
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map(item => serializeCanonical(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries
    .map(([key, entryValue]) => `${canonicalJsonQuote(key)}:${serializeCanonical(entryValue)}`)
    .join(',')}}`;
}
