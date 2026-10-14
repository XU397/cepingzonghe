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
import { canonicalJsonStringify } from '../export/canonicalJson';
import {
  buildTaskFieldRegistry,
  buildTaskContentRegistry,
} from '../export/taskRegistry';
import type {
  ComponentDeclaration,
  TaskDeclaration,
} from '../types';
import { fixtureComponents, fixtureTask, fixturePageNumberBindings } from './testFixtures';

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const CONTRACT_FILE_NAME = 'hci_common_l2_contract.v1.1.0.json';

const readContractFileText = () =>
  readFileSync(
    resolve(
      process.cwd(),
      'src/shared/services/submission/trace/contracts',
      CONTRACT_FILE_NAME
    ),
    'utf8'
  );

const buildOptions = () => ({
  task: fixtureTask,
  components: fixtureComponents,
  pageNumberBindings: fixturePageNumberBindings,
  contractFileContents: {
    [CONTRACT_FILE_NAME]: readContractFileText(),
  },
  digest,
  generatorVersion: '1.0.0',
});

const validate = (build: ReturnType<typeof buildContractPackage>, contractTexts?: Record<string, string>) =>
  validateContractPackageManifest(
    build.manifest,
    build.files,
    digest,
    contractTexts ?? { [CONTRACT_FILE_NAME]: readContractFileText() }
  );

describe('task registry derivation (same source as runtime)', () => {
  it('derives a field registry with pages, required fields, instance and option linkage', () => {
    const registry = buildTaskFieldRegistry(fixtureTask, fixtureComponents, digest);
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
    const first = buildTaskFieldRegistry(fixtureTask, fixtureComponents, digest);
    const second = buildTaskFieldRegistry(fixtureTask, fixtureComponents, digest);
    expect(first.registry_hash).toBe(second.registry_hash);
    expect(first.registry_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('derives a content registry from content instances', () => {
    const registry = buildTaskContentRegistry(fixtureTask, fixtureComponents, digest);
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

    expect(first.manifest.contractCopies[CONTRACT_FILE_NAME]).toMatch(/^[0-9a-f]{64}$/);

    expect(first.manifest.bundleHash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.manifest.bundleHash).toBe(second.manifest.bundleHash);

    artifactNames.forEach(name => {
      expect(first.files[first.manifest.artifacts[name].fileName]).toBeDefined();
    });

    const validation = validate(first);
    expect(validation.errors).toEqual([]);
    expect(validation.ok).toBe(true);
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
    const validation = validateContractPackageManifest(
      build.manifest,
      tamperedFiles,
      digest,
      { [CONTRACT_FILE_NAME]: readContractFileText() }
    );
    expect(validation.ok).toBe(false);
    expect(
      validation.errors.some(e => e.includes('fieldRegistry') || e.includes('hash'))
    ).toBe(true);
  });

  it('rejects an unsupported schema version explicitly', () => {
    const build = buildContractPackage(buildOptions());
    const manifest = { ...build.manifest, schemaVersion: 'hci-declaration-package/0.9' };
    const validation = validateContractPackageManifest(manifest, build.files, digest, {
      [CONTRACT_FILE_NAME]: readContractFileText(),
    });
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
        ...fixtureTask,
        pages: [
          {
            ...fixtureTask.pages[0],
            instances: fixtureTask.pages[0].instances.map(instance =>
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

describe('contract file byte verification (F5)', () => {
  it('rejects when a declared contract file is missing from provided contents', () => {
    const build = buildContractPackage(buildOptions());
    const validation = validateContractPackageManifest(build.manifest, build.files, digest, {});
    expect(validation.ok).toBe(false);
    expect(validation.errors.some(e => e.includes(CONTRACT_FILE_NAME) && e.includes('缺失'))).toBe(true);
  });

  it('rejects tampered contract file bytes', () => {
    const build = buildContractPackage(buildOptions());
    const validation = validate(build, {
      [CONTRACT_FILE_NAME]: `${readContractFileText()}\n// tampered`,
    });
    expect(validation.ok).toBe(false);
    expect(
      validation.errors.some(e => e.includes(CONTRACT_FILE_NAME) && e.includes('字节 hash 不一致'))
    ).toBe(true);
  });

  it('accepts byte-identical contract file content', () => {
    const build = buildContractPackage(buildOptions());
    expect(validate(build).ok).toBe(true);
  });

  it('rejects reimport when manifest contract refs do not match carried contract identity (R2-1)', () => {
    const build = buildContractPackage(buildOptions());
    const staleRefManifest: typeof build.manifest = {
      ...build.manifest,
      contractRefs: [
        { contractId: 'hci-common-l2-contract', version: '1.0.0', relationship: 'inherits' },
      ],
    };
    // 用与构建器相同的方式重建 bundleHash，隔离出「引用一致性」这一个失败面
    const { bundleHash: _omit, ...preImage } = staleRefManifest;
    staleRefManifest.bundleHash = digest(canonicalJsonStringify(preImage));
    const validation = validateContractPackageManifest(
      staleRefManifest,
      build.files,
      digest,
      { [CONTRACT_FILE_NAME]: readContractFileText() }
    );
    expect(validation.ok).toBe(false);
    expect(
      validation.errors.some(
        e => e.includes('合同引用不匹配') && e.includes('1.0.0')
      )
    ).toBe(true);
  });

  it('rejects unregistered contract content smuggled alongside the package (R3-2 bypass)', () => {
    const build = buildContractPackage(buildOptions());
    const staleRefManifest: typeof build.manifest = {
      ...build.manifest,
      contractRefs: [
        { contractId: 'hci-common-l2-contract', version: '1.0.0', relationship: 'inherits' },
      ],
    };
    // 重建自洽 bundleHash（复现审查变异的前提条件）
    const { bundleHash: _omit, ...preImage } = staleRefManifest;
    staleRefManifest.bundleHash = digest(canonicalJsonStringify(preImage));

    // 额外塞入未登记的"1.0.0 正文"，试图喂饱引用匹配
    const smuggled = JSON.stringify({
      contract_id: 'hci-common-l2-contract',
      contract_version: '1.0.0',
    });
    const validation = validateContractPackageManifest(
      staleRefManifest,
      build.files,
      digest,
      {
        [CONTRACT_FILE_NAME]: readContractFileText(),
        'hci_common_l2_contract.v1.0.0.json': smuggled,
      }
    );
    expect(validation.ok).toBe(false);
    // 未登记文件被显式拒绝（不静默忽略）
    expect(
      validation.errors.some(
        e => e.includes('未登记的合同文件') && e.includes('hci_common_l2_contract.v1.0.0.json')
      )
    ).toBe(true);
    // 且引用 1.0.0 仍无法通过身份匹配（登记正文只有 1.1.0）
    expect(
      validation.errors.some(e => e.includes('合同引用不匹配'))
    ).toBe(true);
  });
});

describe('build input validation (F6)', () => {
  it('refuses to build when the declaration references an unknown component', () => {
    const task: TaskDeclaration = {
      ...fixtureTask,
      pages: [
        {
          ...fixtureTask.pages[0],
          instances: [
            { ...fixtureTask.pages[0].instances[0], componentId: 'hci.missing.component' },
          ],
        },
      ],
    };
    expect(() => buildContractPackage({ ...buildOptions(), task })).toThrow(
      /声明校验失败|hci\.missing\.component/
    );
  });

  it('refuses to build when a page lacks a submission page number binding', () => {
    expect(() =>
      buildContractPackage({ ...buildOptions(), pageNumberBindings: [] })
    ).toThrow(/缺少提交页码绑定/);
  });

  it('refuses to build when page number binding has invalid shape', () => {
    expect(() =>
      buildContractPackage({
        ...buildOptions(),
        pageNumberBindings: [
          { pageId: 'export_test_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.1' },
        ],
      })
    ).toThrow(/pageNumber.*提交页码形态/);

    expect(() =>
      buildContractPackage({
        ...buildOptions(),
        pageNumberBindings: [
          { pageId: 'export_test_page', subPageNum: 0, stepIndex: 0, pageNumber: '1.01' },
        ],
      })
    ).toThrow(/subPageNum/);
  });

  it('refuses to build when binding points to an unknown page', () => {
    expect(() =>
      buildContractPackage({
        ...buildOptions(),
        pageNumberBindings: [
          ...fixturePageNumberBindings,
          { pageId: 'unknown_page', subPageNum: 2, stepIndex: 0, pageNumber: '1.02' },
        ],
      })
    ).toThrow(/不存在的页面/);
  });

  it('refuses to build with duplicate instance ids (via declaration validation)', () => {
    const page = fixtureTask.pages[0];
    const task: TaskDeclaration = {
      ...fixtureTask,
      pages: [
        {
          ...page,
          instances: [
            { ...page.instances[0], instanceId: 'inst_dup', fieldId: 'field_a' },
            { ...page.instances[1], instanceId: 'inst_dup', fieldId: 'field_b' },
          ],
        },
      ],
    };
    expect(() => buildContractPackage({ ...buildOptions(), task })).toThrow(
      /声明校验失败|inst_dup/
    );
  });

  it('refuses to build when contractRefs reference a version not carried in contents (R2-1)', () => {
    const unknownVersion: TaskDeclaration = {
      ...fixtureTask,
      contractRefs: [
        { contractId: 'hci-common-l2-contract', version: '9.9.9', relationship: 'inherits' },
      ],
    };
    expect(() => buildContractPackage({ ...buildOptions(), task: unknownVersion })).toThrow(
      /合同引用不匹配.*9\.9\.9/
    );

    // 引用旧版本（正文只有 1.1.0，旧 1.0.0 文件已删除）同样拒绝
    const staleVersion: TaskDeclaration = {
      ...fixtureTask,
      contractRefs: [
        { contractId: 'hci-common-l2-contract', version: '1.0.0', relationship: 'inherits' },
      ],
    };
    expect(() => buildContractPackage({ ...buildOptions(), task: staleVersion })).toThrow(
      /合同引用不匹配.*1\.0\.0/
    );

    // 引用不存在的合同 ID 拒绝
    const unknownId: TaskDeclaration = {
      ...fixtureTask,
      contractRefs: [
        { contractId: 'hci.unknown-contract', version: '1.1.0', relationship: 'inherits' },
      ],
    };
    expect(() => buildContractPackage({ ...buildOptions(), task: unknownId })).toThrow(
      /合同引用不匹配/
    );
  });

  it('rejects ambiguous page number bindings even when the string shape is valid (R2-5)', () => {
    // '9.99' 形态合法但与 stepIndex/subPageNum 的正确值 '1.01' 不一致
    expect(() =>
      buildContractPackage({
        ...buildOptions(),
        pageNumberBindings: [
          { pageId: 'export_test_page', subPageNum: 1, stepIndex: 0, pageNumber: '9.99' },
        ],
      })
    ).toThrow(/不一致，拒绝歧义绑定/);

    // '1.00' 形态合法但补零值错误（正确值为 '1.01'）
    expect(() =>
      buildContractPackage({
        ...buildOptions(),
        pageNumberBindings: [
          { pageId: 'export_test_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.00' },
        ],
      })
    ).toThrow(/不一致，拒绝歧义绑定/);

    // stepIndex 与 pageNumber 不一致（正确值 '2.01'）
    expect(() =>
      buildContractPackage({
        ...buildOptions(),
        pageNumberBindings: [
          { pageId: 'export_test_page', subPageNum: 1, stepIndex: 0, pageNumber: '2.01' },
        ],
      })
    ).toThrow(/不一致，拒绝歧义绑定/);
  });
});

describe('instance configuration identity (F7)', () => {
  const withInstancePatch = (patch: (instance: any) => any) =>
    buildContractPackage({
      ...buildOptions(),
      task: {
        ...fixtureTask,
        pages: [
          {
            ...fixtureTask.pages[0],
            instances: fixtureTask.pages[0].instances.map(instance =>
              instance.instanceId === 'inst_text_1' ? patch(instance) : instance
            ),
          },
        ],
      },
    });

  it('exports placeholder/initialText/conditions/relations into the task manifest', () => {
    const build = withInstancePatch(instance => ({
      ...instance,
      placeholder: '提示语',
      initialText: '恢复文本',
      visibleWhen: { type: 'after_content_exposed' },
      enabledWhen: { type: 'always' },
      relations: [{ kind: 'explains', toInstanceId: 'inst_single' }],
    }));
    const taskManifest = build.files['task-manifest.json'] as Record<string, any>;
    const entry = taskManifest.pages[0].instances.find(
      (i: any) => i.instance_id === 'inst_text_1'
    );
    expect(entry.placeholder).toBe('提示语');
    expect(entry.initial_text).toBe('恢复文本');
    expect(entry.visible_when).toEqual({ type: 'after_content_exposed' });
    expect(entry.enabled_when).toEqual({ type: 'always' });
    expect(entry.relations).toEqual([{ kind: 'explains', toInstanceId: 'inst_single' }]);
  });

  it('changes bundle identity when behavior-affecting instance config changes', () => {
    const base = buildContractPackage(buildOptions());

    const withPlaceholder = withInstancePatch(instance => ({ ...instance, placeholder: '提示语' }));
    expect(withPlaceholder.manifest.bundleHash).not.toBe(base.manifest.bundleHash);

    const withInitialText = withInstancePatch(instance => ({
      ...instance,
      initialText: '恢复文本',
    }));
    expect(withInitialText.manifest.bundleHash).not.toBe(base.manifest.bundleHash);
    expect(withInitialText.manifest.bundleHash).not.toBe(withPlaceholder.manifest.bundleHash);

    const withCondition = withInstancePatch(instance => ({
      ...instance,
      visibleWhen: { type: 'after_content_exposed' },
    }));
    expect(withCondition.manifest.bundleHash).not.toBe(base.manifest.bundleHash);
  });
});

function first(build: ReturnType<typeof buildContractPackage>, artifact: string): string {
  return build.manifest.artifacts[artifact].fileName;
}
