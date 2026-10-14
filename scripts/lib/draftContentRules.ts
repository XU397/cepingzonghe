import { isEducationalTextFreeOfTechIds } from './pageContextImportHash.ts';

/**
 * 教育草稿内容规则（与 backend `PageTaskContextBundleValidator` 对齐）。
 *
 * - 技术编号样式（state_/feat_/ev:/ctx:，任意位置、大小写不敏感、前缀后
 *   至少一个 [A-Za-z0-9_\-:] 字符）：八字段**全部**拒绝；
 * - 禁止词（因果/诊断/干预）：文本小写化后子串匹配（大小写不敏感），除
 *   forbiddenInferences（其字段语义就是以否定语境引用被禁词——backend
 *   D67×S2 D33/D12a 豁免其禁止词扫描）外，其余七个字段拒绝。豁免**只作用
 *   于禁止词，不作用于技术编号**。清单逐字同步 backend PROHIBITED_TERMS；
 *   草稿构建期先挡，避免导入才被 PAGE_TASK_CONTEXT_BUNDLE_INVALID 拒绝。
 *
 * 修复轮 F3 对齐：此前禁词大小写敏感、技术 ID 限前置字符（backend 均为
 * 更宽的匹配），`CAUSE: test`/`记录state_x`/`EV:RUN` 三形态曾被 CP 放过而
 * 被 backend BUNDLE_INVALID 拒——现与 backend `scanProhibitedTerms`/
 * `TECHNICAL_ID_PATTERN` 逐条同规则。
 */

/** backend PageTaskContextBundleValidator.PROHIBITED_TERMS（逐字同步）。 */
export const PROHIBITED_TERMS: string[] = [
  'cause', 'causes', 'caused', 'causal', 'because of', 'due to', 'leads to', 'lead to',
  'result in', 'results in', 'therefore', 'thus', 'hence', 'as a result',
  '导致', '因为', '所以', '因此', '归因', '造成', '引发', '引起', '使得', '促使',
  '源自', '源于', '归结', '带来', '诱发',
  'diagnose', 'diagnosis', 'diagnostic', 'disorder', 'deficit', 'learning disability',
  '诊断', '确诊', '疑似', '判定', '断定', '倾向', '缺陷', '障碍',
  '学习困难', '迟缓', '智力低下', '能力低下',
  'prescribe', 'treat', 'treatment', 'therapy', 'remediate', 'remediation', 'remedial',
  'teach', 'should teach', 'instruct', 'must do', '干预', '治疗', '补救', '整改',
];

/** 允许以否定/禁止语境引用被禁词的字段（backend 同款豁免）。 */
export const PROHIBITED_TERM_EXEMPT_FIELDS = new Set(['forbiddenInferences']);

export function findProhibitedTerm(text: string): string | null {
  // backend scanProhibitedTerms：text.toLowerCase(Locale.ROOT) 后子串匹配
  // （清单本身全小写/中文——大小写不敏感等价于小写化后 contains）。
  const lower = text.toLowerCase();
  for (const term of PROHIBITED_TERMS) {
    if (lower.includes(term)) {
      return term;
    }
  }
  return null;
}

/** 按字段名做内容门禁（technical-id 全字段 + prohibited 除豁免字段）。 */
export function checkEducationalTextField(
  field: string,
  text: string
): { ok: true } | { ok: false; reason: 'tech-id' | 'prohibited'; matched: string } {
  // 技术编号样式：八字段全部拒绝——豁免字段（forbiddenInferences）只豁免
  // 禁止词扫描，不豁免技术编号（backend scanListForTechnicalIdsOnly 同款）。
  if (!isEducationalTextFreeOfTechIds(text)) {
    return { ok: false, reason: 'tech-id', matched: 'state_/feat_/ev:/ctx:' };
  }
  if (!PROHIBITED_TERM_EXEMPT_FIELDS.has(field)) {
    const matched = findProhibitedTerm(text);
    if (matched !== null) {
      return { ok: false, reason: 'prohibited', matched };
    }
  }
  return { ok: true };
}
