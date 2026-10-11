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
 * 5. 序列化：Jackson 默认规则（**字符串路径** writeValueAsString + UTF-8）——
 *    无空白分隔；字符串仅转义英文双引号、反斜杠与控制字符（\b \f \n \r \t
 *    两字符转义；其余 <0x20 为 \u + 四位【大写】十六进制，Jackson
 *    CharTypes.HEX_CHARS）；非 ASCII（含中文与非 BMP 字符）原样写出。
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

/**
 * BE-07 canonical 校验拒绝的技术编号样式正则（教研文字不得冒充技术 ID）。
 * 修复轮 F3 对齐 backend `PageTaskContextBundleValidator.TECHNICAL_ID_PATTERN`：
 * `(?i)(state_|feat_|ev:|ctx:)[A-Za-z0-9_\-:]+`——**任意位置**（无前置字符限制）
 * + **大小写不敏感** + 前缀后至少一个 `[A-Za-z0-9_\-:]` 字符（裸 `ev:` 后跟
 * 空格/中文不构成技术 ID，backend 同样放行）。
 */
const TECHNICAL_ID_PATTERN = /(state_|feat_|ev:|ctx:)[A-Za-z0-9_\-:]+/i;

const LIST_FIELD_NAMES: EducationalFieldName[] = [
  'expectedStrategies',
  'commonDifficulties',
  'possibleBehaviors',
  'alternativeExplanations',
  'forbiddenInferences',
  'observableEvidenceHints',
];

export function isEducationalTextFreeOfTechIds(text: string): boolean {
  return !TECHNICAL_ID_PATTERN.test(text);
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
 * 步骤 5：Jackson 兼容字符串转义（**字符串路径**：writeValueAsString + UTF-8）。
 *
 * backend C05 hash 链是 `PedagogicalContextHashService.hashBundle`：Jackson
 * `writeValueAsString`（char/Writer generator）→ Java String → getBytes(UTF-8)。
 * 该路径只转义英文双引号、反斜杠与控制字符；**非 BMP 字符（> U+FFFF，如
 * U+1F4A1）原样写出**（UTF-16 代理对码元不转义，随后按 UTF-8 编码为 4 字节）。
 * JSON.stringify 与该路径的差别只剩 \uXXXX 转义的小写/大写——Jackson
 * CharTypes.HEX_CHARS 为大写。
 *
 * 【修复轮 F2】与定义包口径（src/shared/assembly/export/canonicalJson.ts，
 * backend `HciCanonicalJson.canonicalBytes` = `writeValueAsBytes` 字节路径）
 * 在非 BMP 字符上**刻意不同**：字节路径把非 BMP 转义为代理对 `\uD83D\uDCA1`，
 * 字符串路径保留实际字符。两条路径不可共用同一转义实现；隔离 HTTP 实证
 * （U+1F4A1 样例）：字符串路径 CP=backend，字节路径口径用在 C05 会得到
 * PAGE_TASK_CONTEXT_IMPORT_CONTENT_HASH_MISMATCH。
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
      // 含代理区码元（0xD800-0xDFFF，即非 BMP 字符的 UTF-16 两码元）：
      // 字符串路径原样输出实际字符（backend 隔离导入实证）。
      out += ch;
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

/**
 * 非 BMP 样例（修复轮 F2 补冻结）：taskObjective 内嵌 U+1F4A1 💡。
 * 双冻结 digest（7b50055f…/99b01eca…）均为 BMP 样例，不能守护非 BMP
 * 字符的序列化口径——字符串路径必须保留实际字符（代理对转义口径会得到
 * 不同 digest 且被 backend 以 IMPORT_CONTENT_HASH_MISMATCH 拒收）。
 * 本 digest 经隔离 backend（hci-cp11-mysql@13411 实例）双向验证后冻结：
 * 错 hash 探针的 diagnostics.actual 与本常量逐字节一致 + 正确 hash 导入
 * IMPORTED（证据 repo-results/HCI-CP-11/evidence/fix-round-1-non-bmp-import.log）。
 */
export const RECIPE_NON_BMP_INPUT: EducationalContent = {
  ...RECIPE_EXAMPLE_INPUT,
  taskObjective: '整理💡测评样本清单，选择合适的整理方式并说明理由',
};

export const RECIPE_NON_BMP_DIGEST =
  'sha256:5dbbd7b392b61db1bea1f8a371d4deeb6206b2a98c4e3e36fab193a8de82e2fa';
