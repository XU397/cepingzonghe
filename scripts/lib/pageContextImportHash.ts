import { createHash } from 'node:crypto';

/**
 * C05 导入内容 hash 配方（HCI-BE-07 契约 §6，与 backend
 * `PageTaskContextHashService.hashImportContent` 逐字节一致）。
 *
 * 消费方：education-drafts 构建器（scripts/build-education-drafts.ts）
 * 与隔离导入 runner。配方漂移的守护常量来自 backend 测试
 * `PageContextDraftImportContentHashRecipeTest`（普通样例/控制字符样例）。
 *
 * 配方（任何一步变化都会得到不同 digest）：
 * 1. 归一化：taskObjective/curriculumAnchor trim；六个列表字段逐项 trim
 *    并丢弃空项，保持剩余项顺序。
 * 2. payload：八字段 map（键名固定；键序不影响 hash——第 4 步排序）。
 * 3. 信封：外层恰两键 {"canonicalRuleVersion":"page_task_context_import_content_v1","payload":…}。
 * 4. canonical 化：递归按 Map 键 Java String 自然序升序重排；List 保持源顺序。
 * 5. 序列化：Jackson 默认规则（UTF-8）——无空白分隔；字符串仅转义英文双引号、
 *    反斜杠与控制字符（\b \f \n \r \t 两字符转义；其余 <0x20 为 \u + 四位
 *    【大写】十六进制，Jackson CharTypes.HEX_CHARS）；非 ASCII（含中文）原样写出。
 * 6. digest：UTF-8 SHA-256，输出 "sha256:" + 小写 hex。
 */

export const IMPORT_CONTENT_CANONICAL_RULE_VERSION = 'page_task_context_import_content_v1';

export const EDUCATIONAL_FIELD_NAMES = [
  'taskObjective',
  'curriculumAnchor',
  'expectedStrategies',
  'commonDifficulties',
  'possibleBehaviors',
  'alternativeExplanations',
  'forbiddenInferences',
  'observableEvidenceHints',
] as const;

export type EducationalFieldName = (typeof EDUCATIONAL_FIELD_NAMES)[number];

export interface EducationalContent {
  taskObjective: string;
  curriculumAnchor: string;
  expectedStrategies: string[];
  commonDifficulties: string[];
  possibleBehaviors: string[];
  alternativeExplanations: string[];
  forbiddenInferences: string[];
  observableEvidenceHints: string[];
}

/** BE-07 canonical 校验拒绝的技术编号样式前缀（教研文字不得冒充技术 ID）。 */
const TECH_ID_PREFIX_PATTERN = /(?:^|[\s（(【\[])(?:state_|feat_|ev:|ctx:)/;

const LIST_FIELD_NAMES: EducationalFieldName[] = [
  'expectedStrategies',
  'commonDifficulties',
  'possibleBehaviors',
  'alternativeExplanations',
  'forbiddenInferences',
  'observableEvidenceHints',
];

export function isEducationalTextFreeOfTechIds(text: string): boolean {
  return !TECH_ID_PREFIX_PATTERN.test(text);
}

/** 步骤 1：归一化（与 backend 同步：文本 trim、列表逐项 trim 丢空保序）。 */
export function normalizeEducationalContent(content: EducationalContent): EducationalContent {
  const normalized: EducationalContent = {
    taskObjective: content.taskObjective.trim(),
    curriculumAnchor: content.curriculumAnchor.trim(),
  } as EducationalContent;
  for (const field of LIST_FIELD_NAMES) {
    normalized[field] = (content[field] ?? [])
      .map(item => (item ?? '').trim())
      .filter(item => item.length > 0);
  }
  return normalized;
}

/**
 * 步骤 5：Jackson 兼容字符串转义。
 * JSON.stringify 与 Jackson 的差别有两处，均需对齐：
 * - \uXXXX 转义的小写/大写——Jackson CharTypes.HEX_CHARS 为大写；
 * - 非 BMP 字符（> U+FFFF，如 U+1F4A1）——Jackson 2.12 转义为 UTF-16
 *   代理对 \uD83D\uDCA1，而 JSON.stringify 原样输出（HCI-CP-11 隔离联调
 *   实证；与 src/shared/assembly/export/canonicalJson.ts 同口径）。
 */
export function jacksonQuote(value: string): string {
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

/** 步骤 4+5：递归键升序 + Jackson 序列化（无空白分隔）。 */
export function jacksonCanonicalSerialize(value: unknown): string {
  if (value === null) {
    return 'null';
  }
  if (Array.isArray(value)) {
    return `[${value.map(item => jacksonCanonicalSerialize(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entryValue]) => entryValue !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries
      .map(([key, entryValue]) => `${jacksonQuote(key)}:${jacksonCanonicalSerialize(entryValue)}`)
      .join(',')}}`;
  }
  if (typeof value === 'string') {
    return jacksonQuote(value);
  }
  // 数字/布尔：本配方 payload 只含字符串与字符串数组，此处仅兜底。
  return JSON.stringify(value);
}

/** 步骤 2+3：信封（外层恰两键）。 */
export function buildImportContentEnvelope(content: EducationalContent): {
  canonicalRuleVersion: string;
  payload: EducationalContent;
} {
  return {
    canonicalRuleVersion: IMPORT_CONTENT_CANONICAL_RULE_VERSION,
    payload: normalizeEducationalContent(content),
  };
}

/** 完整配方：归一化 → 信封 → canonical → Jackson 序列化 → UTF-8 SHA-256。 */
export function computeImportContentHash(content: EducationalContent): string {
  const serialized = jacksonCanonicalSerialize(buildImportContentEnvelope(content));
  const digest = createHash('sha256').update(serialized, 'utf8').digest('hex');
  return `sha256:${digest}`;
}

/** 控制字符样例构造：U+001B 内嵌（源码不落原始控制字节）。 */
const U_001B = String.fromCharCode(0x1b);

/**
 * 与 backend 测试固化的 digest 常量（配方漂移守护）。
 * 输入为 C05 契约 §6 的工作示例（含空白项/空串归一化样例）。
 */
export const RECIPE_EXAMPLE_INPUT: EducationalContent = {
  taskObjective: '  整理测评样本清单，选择合适的整理方式并说明理由  ',
  curriculumAnchor: '课程依据-数据处理与整理',
  expectedStrategies: [' 按时间顺序整理 ', '', '按类别整理'],
  commonDifficulties: ['忽略保存条件', '  '],
  possibleBehaviors: ['先浏览材料再作答'],
  alternativeExplanations: ['读题慢不等于不会'],
  forbiddenInferences: ['不能由错选推断学生粗心'],
  observableEvidenceHints: ['理由一是否提到样本数量'],
};

export const RECIPE_EXAMPLE_DIGEST =
  'sha256:7b50055fcea847fd2ae7fb9b701191fa4730f7338f3b31bcb89102462cb83df1';

/** 控制字符样例：taskObjective 内嵌 U+001B（转义必须为大写十六进制）。 */
export const RECIPE_CONTROL_CHAR_INPUT: EducationalContent = {
  ...RECIPE_EXAMPLE_INPUT,
  taskObjective: `整理${U_001B}测评样本清单，选择合适的整理方式并说明理由`,
};

export const RECIPE_CONTROL_CHAR_DIGEST =
  'sha256:99b01ecaff02e7cb322a7148696103a7bc424d93c49ff594ed2cb233e00b7b2c';
