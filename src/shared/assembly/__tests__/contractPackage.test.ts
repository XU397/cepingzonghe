import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildContractPackage,
  validateContractPackageManifest,
  assertNoSameVersionContentDrift,
  HCI_DECLARATION_PACKAGE_SCHEMA_VERSION,
  HCI_CONTRACT_GENERATOR_ID,
} from '../export/contractPackage';
import {
  buildTaskFieldRegistry,
  buildTaskContentRegistry,
} from '../export/taskRegistry';
import type {
  ComponentDeclaration,
  TaskDeclaration,
} from '../types';

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const readContractFileText = () =>
  readFileSync(
    resolve(
      process.cwd(),
      'src/shared/services/submission/trace/contracts/hci_common_l2_contract.v1.0.json'
    ),
    'utf8'
  );

const components: ComponentDeclaration[] = [
  {
    componentId: 'hci.content.block',
    componentKind: 'content',
    version: '1.0.0',
    displayName: '内容呈现块',
    description: '内容',
    configKeys: ['content.body'],
    valueStructure: '无答案值',
    events: [{ eventType: 'CONTENT_EXPOSE', whenToEmit: '挂载', actor: 'system' }],
    collectionBoundary: '仅边界事件',
  },
  {
    componentId: 'hci.choice.single',
    componentKind: 'single_choice',
    version: '1.0.0',
    displayName: '单选组',
    description: '单选',
    configKeys: ['options'],
    valueStructure: 'optionId',
    events: [{ eventType: 'SELECT_ANSWER', whenToEmit: '点击选项', actor: 'student' }],
    collectionBoundary: '每次有效点击一条',
  },
  {
    componentId: 'hci.choice.multi',
    componentKind: 'multi_choice',
    version: '1.0.0',
    displayName: '多选组',
    description: '多选',
    configKeys: ['options'],
    valueStructure: 'optionId 数组',
    events: [{ eventType: 'CHECKBOX_TOGGLE', whenToEmit: '勾选/取消', actor: 'student' }],
    collectionBoundary: '每次勾选/取消一条',
  },
  {
    componentId: 'hci.text.input',
    componentKind: 'text_input',
    version: '1.0.0',
    displayName: '文本输入',
    description: '文本',
    configKeys: ['placeholder'],
    valueStructure: 'string',
    events: [{ eventType: 'TEXT_FOCUS', whenToEmit: '聚焦', actor: 'student' }],
    collectionBoundary: '合并粒度',
  },
];

const task: TaskDeclaration = {
  moduleId: 'hci-export-test',
  moduleName: '导出测试模块',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-export-test-family',
  pages: [
    {
      pageId: 'export_test_page',
      pageType: 'HCI_EXPORT_TEST_PAGE',
      order: 1,
      title: '导出测试页',
      instances: [
        {
          instanceId: 'inst_content',
          componentId: 'hci.content.block',
          fieldId: 'intro_content',
          content: {
            title: '情景',
            body: '请阅读以下材料完成作答。',
            materials: ['material_intro.png'],
          },
        },
        {
          instanceId: 'inst_single',
          componentId: 'hci.choice.single',
          fieldId: 'field_single',
          questionText: '选择一个答案',
          required: true,
          options: [
            { optionId: 'option_a', label: '甲' },
            { optionId: 'option_b', label: '乙' },
          ],
        },
        {
          instanceId: 'inst_multi',
          componentId: 'hci.choice.multi',
          fieldId: 'field_multi',
          questionText: '选择多个因素',
          options: [
            { optionId: 'option_a', label: '温度' },
            { optionId: 'option_b', label: '湿度' },
          ],
        },
        {
          instanceId: 'inst_text_1',
          componentId: 'hci.text.input',
          fieldId: 'field_text_1',
          questionText: '想法一',
          required: true,
        },
        {
          instanceId: 'inst_text_2',
          componentId: 'hci.text.input',
          fieldId: 'field_text_2',
          questionText: '想法二',
        },
      ],
      facts: [
        { kind: 'constraint', id: 'fact_require_text1', description: '想法一必答', sourceInstanceId: 'inst_text_1' },
      ],
    },
  ],
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.0.0', relationship: 'inherits' },
  ],
  source: { repo: 'cp', path: 'src/submodules/hci-export-test/declaration.ts' },
};

const pageNumberBindings = [
  { pageId: 'export_test_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.01' },
];

const buildOptions = () => ({
  task,
  components,
  pageNumberBindings,
  contractFileContents: {
    'hci_common_l2_contract.v1.0.json': readContractFileText(),
  },
  digest,
  generatorVersion: '1.0.0',
});

describe('task registry derivation (same source as runtime)', () => {
  it('derives a field registry with pages, required fields, instance and option linkage', () => {
    const registry = buildTaskFieldRegistry(task, components, digest);
    expect(registry.registry_type).toBe('field_registry');
    expect(registry.registry_version).toBe('hci-export-test-field-registry-1.0.0');
    expect(registry.task_family).toBe('hci-export-test-family');

    const page = registry.pages.export_test_page;
    expect(page.page_index).toBe(1);
    expect(page.page_type).toBe('HCI_EXPORT_TEST_PAGE');
    expect(page.required_fields).toEqual(['field_single', 'field_text_1']);

    expect(page.fields.field_single.instance_id).toBe('inst_single');
    expect(page.fields.field_single.component_id).toBe('hci.choice.single');
    expect(page.fields.field_single.question_text).toBe('选择一个答案');
    expect(Object.keys(page.fields.field_single.options)).toEqual(['option_a', 'option_b']);
    expect(page.fields.field_single.options.option_a.label).toBe('甲');

    expect(page.fields.field_text_2.required).toBe(false);
    // content 实例也进入 field registry（content_id 定位）
    expect(page.fields.intro_content.field_role).toBe('content_block');
  });

  it('computes a stable registry hash over canonical JSON excluding the hash field', () => {
    const first = buildTaskFieldRegistry(task, components, digest);
    const second = buildTaskFieldRegistry(task, components, digest);
    expect(first.registry_hash).toBe(second.registry_hash);
    expect(first.registry_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('derives a content registry from content instances', () => {
    const registry = buildTaskContentRegistry(task, components, digest);
    expect(registry.registry_type).toBe('content_registry');
    const block = registry.pages.export_test_page.content_blocks.intro_content;
    expect(block.title).toBe('情景');
    expect(block.body).toBe('请阅读以下材料完成作答。');
    expect(block.materials).toEqual(['material_intro.png']);
  });
});

describe('contract package build & validate', () => {
  it('produces a manifest with identity, artifacts, contract hashes and deterministic bundle hash', () => {
    const first = buildContractPackage(buildOptions());
    const second = buildContractPackage(buildOptions());
    expect(first.manifest.schemaVersion).toBe(HCI_DECLARATION_PACKAGE_SCHEMA_VERSION);
    expect(first.manifest.moduleId).toBe('hci-export-test');
    expect(first.manifest.generatedBy.generator).toBe(HCI_CONTRACT_GENERATOR_ID);
    expect(first.manifest.generatedBy.repo).toBe('cp');
    expect(first.manifest.source.path).toBe('src/submodules/hci-export-test/declaration.ts');

    const artifactNames = Object.keys(first.manifest.artifacts).sort();
    expect(artifactNames).toEqual(
      ['componentCatalog', 'contentRegistry', 'fieldRegistry', 'pageFacts', 'taskManifest'].sort()
    );

    expect(first.manifest.contractCopies['hci_common_l2_contract.v1.0.json']).toMatch(
      /^[0-9a-f]{64}$/
    );

    expect(first.manifest.bundleHash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.manifest.bundleHash).toBe(second.manifest.bundleHash);

    // 每个产物文件都在 files 输出中
    artifactNames.forEach(name => {
      expect(first.files[first.manifest.artifacts[name].fileName]).toBeDefined();
    });

    const validation = validateContractPackageManifest(first.manifest, first.files, digest);
    expect(validation.ok).toBe(true);
    expect(validation.errors).toEqual([]);
  });

  it('task manifest keeps logical pageId distinct from submission page number binding', () => {
    const build = buildContractPackage(buildOptions());
    const taskManifest = build.files[
      first(build, 'taskManifest')
    ] as Record<string, any>;
    const page = taskManifest.pages[0];
    expect(page.page_id).toBe('export_test_page');
    expect(page.page_number_binding.pageNumber).toBe('1.01');
    expect(page.page_number_binding.subPageNum).toBe(1);
    expect(page.page_number_binding.stepIndex).toBe(0);
  });

  it('page facts carry materials, actionable objects, constraints and their sources', () => {
    const build = buildContractPackage(buildOptions());
    const pageFacts = build.files[first(build, 'pageFacts')] as Record<string, any>;
    const page = pageFacts.pages.export_test_page;

    expect(page.materials).toEqual([
      expect.objectContaining({ id: 'material_intro.png', source: expect.stringContaining('inst_content') }),
    ]);
    expect(
      page.actionable_objects.some((entry: any) => entry.id === 'inst_single')
    ).toBe(true);
    expect(
      page.actionable_objects.some((entry: any) => entry.id === 'inst_text_1')
    ).toBe(true);
    expect(page.constraints).toEqual([
      expect.objectContaining({ id: 'fact_require_text1', description: '想法一必答' }),
    ]);
    expect(page.system_feedback).toEqual([]);
  });

  it('component catalog exposes declarations with usage counts from the same source', () => {
    const build = buildContractPackage(buildOptions());
    const catalog = build.files[first(build, 'componentCatalog')] as Record<string, any>;
    expect(catalog.catalog_type).toBe('hci-component-catalog');
    const byId = new Map(catalog.components.map((c: any) => [c.componentId, c]));
    expect(byId.get('hci.text.input').usage.instanceCount).toBe(2);
    expect(byId.get('hci.content.block').usage.instanceCount).toBe(1);
    expect(byId.get('hci.text.input').collectionBoundary.length).toBeGreaterThan(0);
  });

  it('rejects a tampered artifact (content hash mismatch)', () => {
    const build = buildContractPackage(buildOptions());
    const tamperedFiles = {
      ...build.files,
      [build.manifest.artifacts.fieldRegistry.fileName]: {
        ...(build.files[build.manifest.artifacts.fieldRegistry.fileName] as object),
        tampered: true,
      },
    };
    const validation = validateContractPackageManifest(build.manifest, tamperedFiles, digest);
    expect(validation.ok).toBe(false);
    expect(
      validation.errors.some(e => e.includes('fieldRegistry') || e.includes('hash'))
    ).toBe(true);
  });

  it('rejects an unsupported schema version explicitly', () => {
    const build = buildContractPackage(buildOptions());
    const manifest = { ...build.manifest, schemaVersion: 'hci-declaration-package/0.9' };
    const validation = validateContractPackageManifest(manifest, build.files, digest);
    expect(validation.ok).toBe(false);
    expect(validation.errors.some(e => e.includes('schemaVersion'))).toBe(true);
  });

  it('accepts identical packages and rejects same-version content drift (AC05 negative)', () => {
    const original = buildContractPackage(buildOptions());
    const identical = buildContractPackage(buildOptions());
    expect(() => assertNoSameVersionContentDrift(original.manifest, identical.manifest)).not.toThrow();

    const rebuilt = buildContractPackage({
      ...buildOptions(),
      task: {
        ...task,
        pages: [
          {
            ...task.pages[0],
            instances: task.pages[0].instances.map(instance =>
              instance.instanceId === 'inst_text_1'
                ? { ...instance, questionText: '想法一（改）' }
                : instance
            ),
          },
        ],
      },
    });
    expect(() =>
      assertNoSameVersionContentDrift(original.manifest, rebuilt.manifest)
    ).toThrow(/同版本|drift/i);
  });
});

function first(build: ReturnType<typeof buildContractPackage>, artifact: string): string {
  return build.manifest.artifacts[artifact].fileName;
}
