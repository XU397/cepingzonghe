import { readFile } from 'node:fs/promises';

/**
 * 合同文件文本的归一化读取（HCI-CP-02）。
 *
 * 已发布合同身份（contractCopies 字节 hash 与随包 bundleHash）以 LF 字节
 * 定义。Windows `core.autocrlf=true` 检出会把仓库内 LF 文件转成 CRLF，
 * 同一内容在不同检出形态下会算出不同 hash——这不是内容漂移，却会让导出
 * 守卫与同步测试在全新 worktree 上失败。
 *
 * 本读取器把 CRLF 折叠回 LF 后返回：LF 检出字节不变；CRLF 检出恢复为
 * 发布字节；任何真实内容篡改仍然改变 hash。归一化仅折叠行尾，不做其他
 * 内容改写。
 */
export async function readContractTextNormalized(filePath: string): Promise<string> {
  const raw = await readFile(filePath, 'utf8');
  return raw.replace(/\r\n/g, '\n');
}
