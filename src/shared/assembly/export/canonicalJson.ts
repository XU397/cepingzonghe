/**
 * 规范化 JSON 序列化：键排序、稳定字符串。
 * 合同包与 registry 的 hash 均基于本序列化结果计算，
 * 保证同内容在任意构建环境下得到相同 hash。
 */
export function canonicalJsonStringify(value: unknown): string {
  return serializeCanonical(value);
}

function serializeCanonical(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value ?? null);
  }
  if (Array.isArray(value)) {
    return `[${value.map(item => serializeCanonical(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries
    .map(([key, entryValue]) => `${JSON.stringify(key)}:${serializeCanonical(entryValue)}`)
    .join(',')}}`;
}
