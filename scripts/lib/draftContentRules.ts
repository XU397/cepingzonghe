import { isEducationalTextFreeOfTechIds } from './pageContextImportHash.ts';

/**
 * 教育草稿内容规则（与 backend `PageTaskContextBundleValidator` 对齐）。
 *
 * - 技术编号样式（state_/feat_/ev:/ctx:）：八字段全部拒绝；
 * - 禁止词（因果/诊断/干预）：除 forbiddenInferences（其字段语义就是以否定语境
 *   引用被禁词——backend D67×S2 D33/D12a 豁免其禁止词扫描）外，其余七个字段
 *   拒绝。清单逐字同步 backend PROHIBITED_TERMS；草稿构建期先挡，避免导入
 *   才被 PAGE_TASK_CONTEXT_BUNDLE_INVALID 拒绝。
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
  for (const term of PROHIBITED_TERMS) {
    if (text.includes(term)) {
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
