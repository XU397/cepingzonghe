import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeImportContentHash,
  isEducationalTextFreeOfTechIds,
  jacksonCanonicalSerialize,
  jacksonQuote,
  RECIPE_CONTROL_CHAR_DIGEST,
  RECIPE_CONTROL_CHAR_INPUT,
  RECIPE_EXAMPLE_DIGEST,
  RECIPE_EXAMPLE_INPUT,
  RECIPE_NON_BMP_DIGEST,
  RECIPE_NON_BMP_INPUT,
  type EducationalContent,
} from '../lib/pageContextImportHash.ts';
import {
  assertNoEscapeResidue,
  buildEducationDraftBundles,
  EducationDraftError,
  toImportRequestBody,
} from '../lib/educationDrafts.ts';

/**
 * HCI-CP-11 AC02/AC04 守护测试：
 * - C05 §6 hash 配方与 backend 固化常量逐字节一致（含控制字符大写转义负对照）；
 * - 四模块教育草稿覆盖全部逻辑页且身份绑定 generated 发布产物；
 * - 教研文字不含技术编号样式（BE-07 canonical 校验前置）；
 * - 请求体字段与 C05 §4.1 一致（未知字段在 backend 被拒）；
 * - 人工教育内容不进入构建产物（AC04：不被构建直接发布）。
 */

const REPO_ROOT = path.resolve(process.cwd());

describe('C05 import content hash recipe (HCI-CP-11 AC02)', () => {
  it('reproduces backend frozen digest for the contract worked example', () => {
    expect(computeImportContentHash(RECIPE_EXAMPLE_INPUT)).toBe(RECIPE_EXAMPLE_DIGEST);
  });

  it('reproduces backend frozen digest for the control-char example (uppercase \\u hex)', () => {
    expect(computeImportContentHash(RECIPE_CONTROL_CHAR_INPUT)).toBe(RECIPE_CONTROL_CHAR_DIGEST);
  });

  it('escapes control characters as uppercase hex (Jackson CharTypes.HEX_CHARS)', () => {
    // U+001B 必须转义为大写 \u001B；小写口径会得到不同 digest（契约负对照）
    expect(jacksonQuote(String.fromCharCode(0x1b))).toBe('"\\u001B"');
  });

  it('lowercase-hex variant produces a different digest (negative control)', () => {
    const envelope = {
      canonicalRuleVersion: 'page_task_context_import_content_v1',
      payload: RECIPE_CONTROL_CHAR_INPUT,
    };
    const lowercaseSerialized = jacksonCanonicalSerialize(envelope)
      .replace(/\\u([0-9A-F]{4})/g, (_m, hex: string) => `\\u${hex.toLowerCase()}`);
    const lowercaseDigest = `sha256:${createHash('sha256')
      .update(lowercaseSerialized, 'utf8')
      .digest('hex')}`;
    expect(lowercaseDigest).not.toBe(RECIPE_CONTROL_CHAR_DIGEST);
  });

  it('keeps non-ASCII (Chinese) unescaped', () => {
    expect(jacksonQuote('中文内容')).toBe('"中文内容"');
  });

  it('reproduces backend frozen digest for the non-BMP example (fix-round F2, actual chars kept)', () => {
    // 字符串路径（writeValueAsString + UTF-8）保留非 BMP 实际字符；
    // digest 经隔离 backend 双向验证（错 hash mismatch.actual 一致 + 正确 hash 导入 IMPORTED）
    expect(computeImportContentHash(RECIPE_NON_BMP_INPUT)).toBe(RECIPE_NON_BMP_DIGEST);
  });

  it('keeps non-BMP characters (U+1F4A1) as actual characters, not surrogate-pair escapes', () => {
    const lightbulb = '💡'; // U+1F4A1 = UTF-16 surrogate对 D83D DCA1
    expect(jacksonQuote(`a${lightbulb}b`)).toBe(`"a${lightbulb}b"`);
    // 字节路径口径（定义包 canonicalJson 转义代理对）用在 C05 会得到不同 digest——负对照
    const escaped = jacksonCanonicalSerialize({
      canonicalRuleVersion: 'page_task_context_import_content_v1',
      payload: RECIPE_NON_BMP_INPUT,
    }).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, pair =>
      pair
        .split('')
        .map(unit => `\\u${unit.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`)
        .join('')
    );
    const escapedDigest = `sha256:${createHash('sha256').update(escaped, 'utf8').digest('hex')}`;
    expect(escapedDigest).not.toBe(RECIPE_NON_BMP_DIGEST);
  });
});

describe('education drafts across all student modules', () => {
  it('covers every logical page and binds identities to exported packages', async () => {
    const bundles = await buildEducationDraftBundles();
    expect(bundles.map(bundle => bundle.moduleId)).toEqual([
      'g8-banana-browning-experiment',
      'g7-honey-viscosity-experiment',
      'g7-experiment',
      'g4-experiment',
      'g8-drone-imaging',
      'g8-mikania-experiment',
      'g8-pv-sand-experiment',
    ]);
    expect(bundles.map(bundle => bundle.pages.length)).toEqual([14, 14, 13, 12, 7, 7, 7]);
    for (const bundle of bundles) {
      expect(bundle.declarationVersion).toMatch(/^\d+\.\d+\.\d+$/);
      expect(bundle.bundleHash).toMatch(/^[0-9a-f]{64}$/);
      for (const page of bundle.pages) {
        expect(page.declarationVersion).toBe(bundle.declarationVersion);
        expect(page.bundleHash).toBe(bundle.bundleHash);
        expect(page.contentHash).toMatch(/^sha256:[0-9a-f]{64}$/);
      }
    }
  });

  it('gives every page a distinct content hash', async () => {
    const bundles = await buildEducationDraftBundles();
    const hashes = bundles.flatMap(bundle => bundle.pages.map(page => page.contentHash));
    expect(new Set(hashes).size).toBe(hashes.length);
  });

  it('keeps educational text free of technical-id styles', async () => {
    const bundles = await buildEducationDraftBundles();
    for (const bundle of bundles) {
      for (const page of bundle.pages) {
        for (const [field, value] of Object.entries(page.educationalContent)) {
          const texts: string[] = Array.isArray(value) ? value : [value as string];
          for (const text of texts) {
            expect(
              isEducationalTextFreeOfTechIds(text),
              `${bundle.moduleId}/${page.pageId}.${field}`
            ).toBe(true);
          }
        }
      }
    }
  });

  it('emits request bodies with exactly the C05 documented fields', async () => {
    const bundles = await buildEducationDraftBundles();
    const sample = bundles[0]!.pages[0]!;
    const body = toImportRequestBody(sample);
    expect(Object.keys(body).sort()).toEqual(
      [
        'bundleHash',
        'contentHash',
        'declarationVersion',
        'educationalContent',
        'moduleId',
        'pageId',
        'source',
      ].sort()
    );
    expect(Object.keys(body.source as object).sort()).toEqual(['generator', 'reference']);
    const content = body.educationalContent as EducationalContent;
    expect(Object.keys(content).sort()).toEqual(
      [
        'alternativeExplanations',
        'commonDifficulties',
        'curriculumAnchor',
        'expectedStrategies',
        'forbiddenInferences',
        'observableEvidenceHints',
        'possibleBehaviors',
        'taskObjective',
      ].sort()
    );
  });

  it('rejects backend prohibited terms in non-exempt fields (content gate mirrors the validator)', async () => {
    const { checkEducationalTextField, findProhibitedTerm } = await import(
      '../lib/draftContentRules.ts'
    );
    // 因果/诊断/干预词在七个字段拒绝（backend PROHIBITED_TERMS 对齐）；
    // 英文词存在子串包含（cause ⊂ because of），断言命中而非精确词序
    for (const term of ['导致', '引发', '诊断', '倾向', '干预']) {
      expect(findProhibitedTerm(`示例句包含${term}表述`)).toBe(term);
    }
    expect(findProhibitedTerm('sample because of this')).toBeTruthy();
    expect(checkEducationalTextField('taskObjective', '激发探究兴趣')).toEqual({ ok: true });
    expect(checkEducationalTextField('taskObjective', '引发探究兴趣').ok).toBe(false);
    // forbiddenInferences 以否定语境引用被禁词——禁止词豁免（backend D33 同款），技术 ID 仍拦
    expect(checkEducationalTextField('forbiddenInferences', '不得由错选推断学生粗心').ok).toBe(true);
    expect(checkEducationalTextField('forbiddenInferences', '不得出现 ev:run 形式标识').ok).toBe(false);
    // 草稿正文整体免禁词（隔离导入被拒的前置守护）
    const bundles = await buildEducationDraftBundles();
    for (const bundle of bundles) {
      for (const page of bundle.pages) {
        for (const [field, value] of Object.entries(page.educationalContent)) {
          const texts: string[] = Array.isArray(value) ? value : [value as string];
          for (const text of texts) {
            if (field === 'forbiddenInferences') continue;
            expect(findProhibitedTerm(text), `${bundle.moduleId}/${page.pageId}.${field}`).toBeNull();
          }
        }
      }
    }
  });

  it('matches backend rule shapes for prohibited terms and technical ids (fix-round F3)', async () => {
    const { checkEducationalTextField } = await import('../lib/draftContentRules.ts');
    // 实证三形态收编（CP 此前放过、backend BUNDLE_INVALID 拒）：
    // 1) 大写禁词：backend 小写化后子串匹配
    expect(checkEducationalTextField('taskObjective', 'CAUSE: test')).toEqual({
      ok: false,
      reason: 'prohibited',
      matched: 'cause',
    });
    // 2) 嵌入式技术 ID：backend 任意位置匹配（无前置字符限制）
    expect(checkEducationalTextField('commonDifficulties', '记录state_x 读数').ok).toBe(false);
    expect(isEducationalTextFreeOfTechIds('记录state_x 读数')).toBe(false);
    // 3) 大小写不敏感技术 ID
    expect(checkEducationalTextField('possibleBehaviors', 'EV:RUN 事件').ok).toBe(false);
    expect(isEducationalTextFreeOfTechIds('EV:RUN 事件')).toBe(false);
    // backend 正则要求前缀后至少一个 [A-Za-z0-9_:-] 字符——裸前缀（后接空格/中文）两侧都放行
    expect(isEducationalTextFreeOfTechIds('说明 ev: 前缀不被接受')).toBe(true);
    expect(checkEducationalTextField('taskObjective', '说明 ctx: 前缀').ok).toBe(true);
    // 豁免只作用于禁词、不作用于技术 ID（backend scanListForTechnicalIdsOnly 同款）
    expect(checkEducationalTextField('forbiddenInferences', '不得把行为诊断为学生缺陷').ok).toBe(true);
    expect(checkEducationalTextField('forbiddenInferences', '不得出现 EV:RUN 标识').ok).toBe(false);
    expect(checkEducationalTextField('forbiddenInferences', '不得出现 feat_x 标识').ok).toBe(false);
    // 对照：非豁免字段命中禁词仍拒
    expect(checkEducationalTextField('expectedStrategies', '不得把行为诊断为学生缺陷').ok).toBe(false);
  });

  it('rejects escape residue / glued list items (fix-round F6)', () => {
    // 实证形态：转义残留（反斜杠+引号）与粘连的数组分隔符
    expect(() => assertNoEscapeResidue('判断\\"是\\"却摆不出', 't')).toThrow(EducationDraftError);
    expect(() => assertNoEscapeResidue('全加（21 分钟）而忽略并行", "两个方案相同', 't')).toThrow(
      EducationDraftError
    );
    expect(() => assertNoEscapeResidue('半价算成全价", "只写结果', 't')).toThrow(EducationDraftError);
    // 合法形态不受影响：中文直角引号、普通成对引号（无反斜杠）
    expect(() => assertNoEscapeResidue('「是」即认定现方案最短', 't')).not.toThrow();
    expect(() => assertNoEscapeResidue('对余票"无"的车次仍尝试勾选', 't')).not.toThrow();
  });
});

describe('education content never enters build artifacts (HCI-CP-11 AC04)', () => {
  it('is not referenced by the vite build or the contract-package export pipeline', async () => {
    for (const configPath of ['vite.config.js', 'scripts/export-hci-contract-package.ts']) {
      const source = await readFile(path.join(REPO_ROOT, configPath), 'utf8');
      expect(source.includes('education-drafts'), configPath).toBe(false);
    }
  });

  it('keeps draft text out of the in-memory contract package artifacts', async () => {
    const [{ buildContractPackage, HCI_CONTRACT_GENERATOR_ID }] = await Promise.all([
      import('../../src/shared/assembly/export/contractPackage.ts'),
    ]);
    const { BUILTIN_COMPONENT_DECLARATIONS } = await import(
      '../../src/shared/assembly/builtinComponentDeclarations.ts'
    );
    const { readContractTextNormalized } = await import(
      '../../src/shared/assembly/export/contractText.ts'
    );
    const { encodeCompositePageNum } = await import('../../src/shared/utils/pageMapping.ts');
    const { G4_TASK_DECLARATION, G4_DECLARATION_PAGE_CONFIGS } = await import(
      '../../src/submodules/g4-experiment/declaration.ts'
    );

    const bundles = await buildEducationDraftBundles();
    const g4Drafts = bundles.find(bundle => bundle.moduleId === 'g4-experiment')!;
    const draftSentences = g4Drafts.pages
      .flatMap(page => [page.educationalContent.taskObjective, page.educationalContent.curriculumAnchor])
      .filter(text => text.length >= 8);

    const contractText = await readContractTextNormalized(
      path.join(REPO_ROOT, 'src/shared/services/submission/trace/contracts', 'hci_common_l2_contract.v1.1.0.json')
    );
    const build = buildContractPackage({
      task: G4_TASK_DECLARATION,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: G4_DECLARATION_PAGE_CONFIGS.map(config => ({
        pageId: config.pageId,
        subPageNum: config.subPageNum,
        stepIndex: config.stepIndex,
        pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
      })),
      contractFileContents: { 'hci_common_l2_contract.v1.1.0.json': contractText },
      digest: (value: string) => createHash('sha256').update(value, 'utf8').digest('hex'),
      generatorVersion: '1.0.0',
    });
    void HCI_CONTRACT_GENERATOR_ID;
    const artifactJson = JSON.stringify(build.files);
    for (const sentence of draftSentences) {
      expect(artifactJson.includes(sentence), `draft text leaked: ${sentence}`).toBe(false);
    }
  });
});
