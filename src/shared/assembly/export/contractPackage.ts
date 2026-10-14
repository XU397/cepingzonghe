import { canonicalJsonStringify } from './canonicalJson.ts';
import {
  buildTaskContentRegistry,
  buildTaskFieldRegistry,
  type DigestFn,
} from './taskRegistry.ts';
import { validateTaskDeclaration } from '../validateTaskDeclaration.ts';
import { encodeCompositePageNum } from '../../utils/pageMapping.ts';
import type {
  ComponentDeclaration,
  PageFactEntry,
  TaskDeclaration,
} from '../types.ts';

/**
 * HCI 声明合同包（declaration contract package）构建与校验（HCI-CP-01 AC05）。
 *
 * 从同一声明（组件声明 + 任务组装声明）导出：
 * 组件目录、任务清单（含提交页码绑定）、页面事实、field/content registry，
 * 以及合同文件 hash 与 bundle hash。全部为确定性输出（不含时间戳），
 * 同版本不同内容会被 assertNoSameVersionContentDrift 拒绝。
 */

export const HCI_DECLARATION_PACKAGE_SCHEMA_VERSION = 'hci-declaration-package/1.0';
export const HCI_CONTRACT_GENERATOR_ID = 'export-hci-contract-package';

export interface PageNumberBinding {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
  /** encodeCompositePageNum(stepIndex + 1, subPageNum) 生成的提交页码 */
  pageNumber: string;
}

export interface ContractPackageArtifactMeta {
  fileName: string;
  contentHash: string;
  /** 兼容声明：同一 declarationVersion 下内容不可变 */
  compatibility: 'immutable-within-version';
}

export interface ContractPackageManifest {
  packageId: 'hci-declaration-contract-package';
  schemaVersion: string;
  moduleId: string;
  moduleName: string;
  taskFamily: string;
  declarationVersion: string;
  generatedBy: {
    repo: string;
    generator: string;
    generatorVersion: string;
  };
  source: TaskDeclaration['source'];
  contractRefs: TaskDeclaration['contractRefs'];
  pageNumberBindings: PageNumberBinding[];
  artifacts: {
    componentCatalog: ContractPackageArtifactMeta;
    taskManifest: ContractPackageArtifactMeta;
    pageFacts: ContractPackageArtifactMeta;
    fieldRegistry: ContractPackageArtifactMeta;
    contentRegistry: ContractPackageArtifactMeta;
  };
  /** 随包发布的合同文件（字节 hash，引用不复制语义由合同自身声明） */
  contractCopies: Record<string, string>;
  bundleHash: string;
}

export interface ContractPackageBuild {
  manifest: ContractPackageManifest;
  /** fileName -> JSON-ready 内容 */
  files: Record<string, unknown>;
}

export interface ContractPackageValidationResult {
  ok: boolean;
  errors: string[];
}

export interface BuildContractPackageOptions {
  task: TaskDeclaration;
  components: ComponentDeclaration[];
  pageNumberBindings: PageNumberBinding[];
  /** 合同文件名 → 原文文本（用于字节 hash） */
  contractFileContents: Record<string, string>;
  digest: DigestFn;
  generatorVersion: string;
}

interface TaskManifestInstanceEntry {
  instance_id: string;
  component_id: string;
  component_version: string;
  field_id: string;
  question_text?: string;
  required: boolean;
  option_ids?: string[];
  option_labels?: Record<string, string>;
  placeholder?: string;
  initial_text?: string;
  presentation?: {
    multiline?: boolean;
    rows?: number;
    max_length?: number;
    run_label?: string;
  };
  timeline?: {
    items: Array<Record<string, unknown>>;
    tracks: Array<Record<string, unknown>>;
  };
  route_map?: {
    stations: Array<Record<string, unknown>>;
    routes: Array<Record<string, unknown>>;
  };
  filter?: {
    columns: Array<Record<string, unknown>>;
    items: Array<Record<string, unknown>>;
    conditions?: string[];
    selection_mode?: 'single' | 'multiple';
  };
  pricing?: {
    layout?: string[][];
    total_label?: string;
    unit_label?: string;
  };
  visible_when?: Record<string, unknown>;
  enabled_when?: Record<string, unknown>;
  relations?: Array<Record<string, unknown>>;
  experiment_model?: {
    model_id: string;
    model_version: string;
  };
}

interface TaskManifestPageEntry {
  page_id: string;
  page_type: string;
  order: number;
  title: string;
  page_number_binding: PageNumberBinding;
  instances: TaskManifestInstanceEntry[];
  fact_ids: string[];
}

interface PageFactEntryWithSource extends PageFactEntry {
  source: string;
}

interface PageFactsPage {
  title: string;
  materials: PageFactEntryWithSource[];
  actionable_objects: PageFactEntryWithSource[];
  constraints: PageFactEntryWithSource[];
  system_feedback: PageFactEntryWithSource[];
}

const artifactMeta = (
  fileName: string,
  content: unknown,
  digest: DigestFn
): ContractPackageArtifactMeta => ({
  fileName,
  contentHash: digest(canonicalJsonStringify(content)),
  compatibility: 'immutable-within-version',
});

const SUBMISSION_PAGE_NUMBER_PATTERN = /^[1-9]\d*\.\d{2}$/;

/**
 * 解析合同文件的自身身份（contract_id / contract_version）。
 * 用于「引用身份与随包合同正文一致」检查（R2-1）。
 */
export interface ContractSelfIdentity {
  contractId: string;
  contractVersion: string;
}

export function parseContractSelfIdentity(fileName: string, text: string): ContractSelfIdentity {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`[contractPackage] 合同文件 ${fileName} 不是可解析的 JSON`);
  }
  const record = asRecordOrUndefined(parsed);
  const contractId = record?.contract_id;
  const contractVersion = record?.contract_version;
  if (typeof contractId !== 'string' || !contractId) {
    throw new Error(`[contractPackage] 合同文件 ${fileName} 缺少 contract_id`);
  }
  if (typeof contractVersion !== 'string' || !contractVersion) {
    throw new Error(`[contractPackage] 合同文件 ${fileName} 缺少 contract_version`);
  }
  return { contractId, contractVersion };
}

const asRecordOrUndefined = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

/**
 * 引用身份一致性（R2-1）：每个 contractRef 必须能匹配一个随包合同正文的
 * {contract_id, contract_version}；引用不存在版本或与正文不一致均拒绝。
 */
export function assertContractRefsMatchContents(
  contractRefs: TaskDeclaration['contractRefs'],
  contractFileContents: Record<string, string>
): void {
  const identities = Object.entries(contractFileContents || {}).map(([fileName, text]) => ({
    fileName,
    ...parseContractSelfIdentity(fileName, text),
  }));

  (contractRefs || []).forEach(ref => {
    const matched = identities.some(
      identity => identity.contractId === ref.contractId && identity.contractVersion === ref.version
    );
    if (!matched) {
      const carried = identities
        .map(identity => `${identity.contractId}@${identity.contractVersion}(${identity.fileName})`)
        .join(', ') || '（未提供任何合同正文）';
      throw new Error(
        `[contractPackage] 合同引用不匹配：contractRefs 声明 ${ref.contractId}@${ref.version}，但随包合同正文为 ${carried}；引用的版本必须存在且与正文一致`
      );
    }
  });
}

/**
 * 构建前置校验（F6/R2-5）：声明结构、页码绑定数值与合同引用身份不合法时
 * 禁止生成包。
 * - 任务声明必须通过 validateTaskDeclaration（身份唯一、组件引用存在等）；
 * - 每个页面必须有页码绑定，绑定页必须存在；
 * - pageNumber 必须等于 encodeCompositePageNum(stepIndex + 1, subPageNum)
 *   （形态与数值一致，拒绝 '9.99'/'1.00' 等歧义绑定）；
 * - contractRefs 必须与随包合同正文的自身身份一致（R2-1）。
 */
export function assertBuildInputs(
  task: TaskDeclaration,
  components: ComponentDeclaration[],
  pageNumberBindings: PageNumberBinding[],
  contractFileContents: Record<string, string> = {}
): void {
  const declarationValidation = validateTaskDeclaration(task, components);
  if (!declarationValidation.ok) {
    throw new Error(
      `[contractPackage] 任务声明校验失败，拒绝生成合同包：\n${declarationValidation.errors.join(
        '\n'
      )}`
    );
  }

  const bindingByPageId = new Map(pageNumberBindings.map(binding => [binding.pageId, binding]));
  task.pages.forEach(page => {
    const binding = bindingByPageId.get(page.pageId);
    if (!binding) {
      throw new Error(
        `[contractPackage] 页面 "${page.pageId}" 缺少提交页码绑定（pageNumberBindings）`
      );
    }
    if (!Number.isInteger(binding.subPageNum) || binding.subPageNum < 1) {
      throw new Error(
        `[contractPackage] 页面 "${page.pageId}" 的 subPageNum 必须为 ≥1 的整数`
      );
    }
    if (!Number.isInteger(binding.stepIndex) || binding.stepIndex < 0) {
      throw new Error(
        `[contractPackage] 页面 "${page.pageId}" 的 stepIndex 必须为 ≥0 的整数`
      );
    }
    const expectedPageNumber = encodeCompositePageNum(binding.stepIndex + 1, binding.subPageNum);
    if (
      typeof binding.pageNumber !== 'string' ||
      !SUBMISSION_PAGE_NUMBER_PATTERN.test(binding.pageNumber)
    ) {
      throw new Error(
        `[contractPackage] 页面 "${page.pageId}" 的 pageNumber "${binding.pageNumber}" 不符合提交页码形态（应由 encodeCompositePageNum 生成）`
      );
    }
    if (binding.pageNumber !== expectedPageNumber) {
      throw new Error(
        `[contractPackage] 页面 "${page.pageId}" 的 pageNumber "${binding.pageNumber}" 与 encodeCompositePageNum(stepIndex+1=${binding.stepIndex + 1}, subPageNum=${binding.subPageNum}) 的正确值 "${expectedPageNumber}" 不一致，拒绝歧义绑定`
      );
    }
  });
  const pageIds = new Set(task.pages.map(page => page.pageId));
  pageNumberBindings.forEach(binding => {
    if (!pageIds.has(binding.pageId)) {
      throw new Error(
        `[contractPackage] 页码绑定指向任务中不存在的页面 "${binding.pageId}"`
      );
    }
  });

  assertContractRefsMatchContents(task.contractRefs, contractFileContents);
}

export function buildContractPackage(
  options: BuildContractPackageOptions
): ContractPackageBuild {
  const { task, components, pageNumberBindings, contractFileContents, digest, generatorVersion } =
    options;
  assertBuildInputs(task, components, pageNumberBindings, contractFileContents);
  const componentById = new Map(
    components.map(component => [component.componentId, component])
  );
  const bindingByPageId = new Map(
    pageNumberBindings.map(binding => [binding.pageId, binding])
  );

  // ---- component catalog ----
  const usageByComponentId = new Map<string, { pages: string[]; instanceCount: number }>();
  task.pages.forEach(page => {
    page.instances.forEach(instance => {
      const usage = usageByComponentId.get(instance.componentId) || {
        pages: [],
        instanceCount: 0,
      };
      if (!usage.pages.includes(page.pageId)) {
        usage.pages.push(page.pageId);
      }
      usage.instanceCount += 1;
      usageByComponentId.set(instance.componentId, usage);
    });
  });
  const usedComponentIds = [...usageByComponentId.keys()];
  const componentCatalog = {
    catalog_type: 'hci-component-catalog',
    schema_version: HCI_DECLARATION_PACKAGE_SCHEMA_VERSION,
    module_id: task.moduleId,
    declaration_version: task.declarationVersion,
    source: task.source,
    components: components
      .filter(component => usedComponentIds.includes(component.componentId))
      .map(component => ({
        componentId: component.componentId,
        componentKind: component.componentKind,
        version: component.version,
        displayName: component.displayName,
        description: component.description,
        configKeys: [...component.configKeys],
        valueStructure: component.valueStructure,
        events: component.events.map(event => ({ ...event })),
        collectionBoundary: component.collectionBoundary,
        usage: usageByComponentId.get(component.componentId) || {
          pages: [],
          instanceCount: 0,
        },
      })),
  };

  // ---- task manifest ----
  const taskManifest = {
    manifest_type: 'hci-task-manifest',
    schema_version: HCI_DECLARATION_PACKAGE_SCHEMA_VERSION,
    module_id: task.moduleId,
    module_name: task.moduleName,
    task_family: task.taskFamily,
    declaration_version: task.declarationVersion,
    source: task.source,
    contract_refs: task.contractRefs.map(ref => ({ ...ref })),
    pages: task.pages.map<TaskManifestPageEntry>(page => {
      const binding = bindingByPageId.get(page.pageId);
      if (!binding) {
        throw new Error(`[contractPackage] 页面 "${page.pageId}" 缺少提交页码绑定`);
      }
      return {
        page_id: page.pageId,
        page_type: page.pageType,
        order: page.order,
        title: page.title,
        page_number_binding: binding,
        instances: page.instances.map<TaskManifestInstanceEntry>(instance => ({
          instance_id: instance.instanceId,
          component_id: instance.componentId,
          component_version:
            componentById.get(instance.componentId)?.version ||
            (() => {
              throw new Error(
                `[contractPackage] 实例 "${instance.instanceId}" 引用未注册组件 "${instance.componentId}"`
              );
            })(),
          field_id: instance.fieldId,
          ...(instance.questionText ? { question_text: instance.questionText } : {}),
          required: Boolean(instance.required),
          ...(instance.options && instance.options.length > 0
            ? {
                option_ids: instance.options.map(option => option.optionId),
                option_labels: instance.options.reduce<Record<string, string>>(
                  (acc, option) => {
                    acc[option.optionId] = option.label;
                    return acc;
                  },
                  {}
                ),
              }
            : {}),
          ...(instance.placeholder ? { placeholder: instance.placeholder } : {}),
          ...(instance.initialText ? { initial_text: instance.initialText } : {}),
          ...(instance.presentation
            ? {
                presentation: {
                  ...(instance.presentation.multiline !== undefined
                    ? { multiline: instance.presentation.multiline }
                    : {}),
                  ...(instance.presentation.rows !== undefined
                    ? { rows: instance.presentation.rows }
                    : {}),
                  ...(instance.presentation.maxLength !== undefined
                    ? { max_length: instance.presentation.maxLength }
                    : {}),
                  ...(instance.presentation.runLabel !== undefined
                    ? { run_label: instance.presentation.runLabel }
                    : {}),
                },
              }
            : {}),
          ...(instance.visibleWhen
            ? { visible_when: instance.visibleWhen as Record<string, unknown> }
            : {}),
          ...(instance.enabledWhen
            ? { enabled_when: instance.enabledWhen as Record<string, unknown> }
            : {}),
          ...(instance.relations && instance.relations.length > 0
            ? {
                relations: instance.relations.map(relation => ({
                  ...relation,
                })) as Array<Record<string, unknown>>,
              }
            : {}),
          ...(instance.experimentModel
            ? {
                experiment_model: {
                  model_id: instance.experimentModel.modelId,
                  model_version: instance.experimentModel.modelVersion,
                },
              }
            : {}),
          ...(instance.timeline
            ? {
                timeline: {
                  items: instance.timeline.items.map(item => ({ ...item })),
                  tracks: instance.timeline.tracks.map(track => ({ ...track })),
                },
              }
            : {}),
          ...(instance.routeMap
            ? {
                route_map: {
                  stations: instance.routeMap.stations.map(station => ({ ...station })),
                  routes: instance.routeMap.routes.map(route => ({ ...route })),
                },
              }
            : {}),
          ...(instance.filter
            ? {
                filter: {
                  columns: instance.filter.columns.map(column => ({ ...column })),
                  items: instance.filter.items.map(item => ({ ...item })),
                  ...(instance.filter.conditions
                    ? { conditions: [...instance.filter.conditions] }
                    : {}),
                  ...(instance.filter.selectionMode
                    ? { selection_mode: instance.filter.selectionMode }
                    : {}),
                  ...(instance.filter.selectAriaLabel
                    ? { select_aria_label: instance.filter.selectAriaLabel }
                    : {}),
                  ...(instance.filter.unselectAriaLabel
                    ? { unselect_aria_label: instance.filter.unselectAriaLabel }
                    : {}),
                  ...(instance.filter.selectionColumnAriaLabel
                    ? { selection_column_aria_label: instance.filter.selectionColumnAriaLabel }
                    : {}),
                },
              }
            : {}),
          ...(instance.pricing
            ? {
                pricing: {
                  ...(instance.pricing.layout
                    ? { layout: instance.pricing.layout.map(row => [...row]) }
                    : {}),
                  ...(instance.pricing.totalLabel
                    ? { total_label: instance.pricing.totalLabel }
                    : {}),
                  ...(instance.pricing.unitLabel
                    ? { unit_label: instance.pricing.unitLabel }
                    : {}),
                  ...(instance.pricing.keyAriaLabel
                    ? { key_aria_label: instance.pricing.keyAriaLabel }
                    : {}),
                  ...(instance.pricing.calcPlaceholder
                    ? { calc_placeholder: instance.pricing.calcPlaceholder }
                    : {}),
                },
              }
            : {}),
        })),
        fact_ids: page.facts.map(fact => fact.id),
      };
    }),
  };

  // ---- page facts ----
  const pageFacts = {
    facts_type: 'hci-page-facts',
    schema_version: HCI_DECLARATION_PACKAGE_SCHEMA_VERSION,
    module_id: task.moduleId,
    declaration_version: task.declarationVersion,
    source: task.source,
    pages: task.pages.reduce<Record<string, PageFactsPage>>((acc, page) => {
      const materials: PageFactEntryWithSource[] = [];
      const actionableObjects: PageFactEntryWithSource[] = [];
      const constraints: PageFactEntryWithSource[] = [];
      const systemFeedback: PageFactEntryWithSource[] = [];

      page.instances.forEach(instance => {
        const component = componentById.get(instance.componentId);
        if (component?.componentKind === 'content') {
          (instance.content?.materials || []).forEach(material => {
            materials.push({
              kind: 'material',
              id: material,
              description: `素材 ${material}（来自内容实例 ${instance.instanceId}）`,
              sourceInstanceId: instance.instanceId,
              source: `derived:instance:${instance.instanceId}`,
            });
          });
        } else {
          actionableObjects.push({
            kind: 'actionable_object',
            id: instance.instanceId,
            description: `${component?.displayName || instance.componentId}（字段 ${instance.fieldId}）`,
            sourceInstanceId: instance.instanceId,
            source: `derived:instance:${instance.instanceId}`,
          });
        }
      });

      page.facts.forEach(fact => {
        const withSource: PageFactEntryWithSource = {
          ...fact,
          source: fact.sourceInstanceId
            ? `derived:instance:${fact.sourceInstanceId}`
            : 'declaration',
        };
        if (fact.kind === 'material') {
          materials.push(withSource);
        } else if (fact.kind === 'actionable_object') {
          actionableObjects.push(withSource);
        } else if (fact.kind === 'constraint') {
          constraints.push(withSource);
        } else {
          systemFeedback.push(withSource);
        }
      });

      acc[page.pageId] = {
        title: page.title,
        materials,
        actionable_objects: actionableObjects,
        constraints,
        system_feedback: systemFeedback,
      };
      return acc;
    }, {}),
  };

  // ---- registries ----
  const fieldRegistry = buildTaskFieldRegistry(task, components, digest);
  const contentRegistry = buildTaskContentRegistry(task, components, digest);

  // ---- files & manifest ----
  const files: Record<string, unknown> = {
    'component-catalog.json': componentCatalog,
    'task-manifest.json': taskManifest,
    'page-facts.json': pageFacts,
    'field-registry.json': fieldRegistry,
    'content-registry.json': contentRegistry,
  };

  const contractCopies: Record<string, string> = {};
  Object.entries(contractFileContents).forEach(([fileName, text]) => {
    contractCopies[fileName] = digest(text);
  });

  const manifestWithoutHash: Omit<ContractPackageManifest, 'bundleHash'> = {
    packageId: 'hci-declaration-contract-package',
    schemaVersion: HCI_DECLARATION_PACKAGE_SCHEMA_VERSION,
    moduleId: task.moduleId,
    moduleName: task.moduleName,
    taskFamily: task.taskFamily,
    declarationVersion: task.declarationVersion,
    generatedBy: {
      repo: 'cp',
      generator: HCI_CONTRACT_GENERATOR_ID,
      generatorVersion,
    },
    source: task.source,
    contractRefs: task.contractRefs.map(ref => ({ ...ref })),
    pageNumberBindings: pageNumberBindings.map(binding => ({ ...binding })),
    artifacts: {
      componentCatalog: artifactMeta('component-catalog.json', componentCatalog, digest),
      taskManifest: artifactMeta('task-manifest.json', taskManifest, digest),
      pageFacts: artifactMeta('page-facts.json', pageFacts, digest),
      fieldRegistry: artifactMeta('field-registry.json', fieldRegistry, digest),
      contentRegistry: artifactMeta('content-registry.json', contentRegistry, digest),
    },
    contractCopies,
  };

  const bundleHash = digest(canonicalJsonStringify(manifestWithoutHash));
  return { manifest: { ...manifestWithoutHash, bundleHash }, files };
}

/**
 * 重导入校验（F5）：除产物与 bundle hash 外，还必须逐项核验
 * manifest.contractCopies 声明的合同文件原文字节（缺失/篡改均拒绝）。
 *
 * @param files 产物文件内容（fileName → 解析后的 JSON）
 * @param contractFileContents 合同文件原文（fileName → 原始文本）
 */
export function validateContractPackageManifest(
  manifest: ContractPackageManifest,
  files: Record<string, unknown>,
  digest: DigestFn,
  contractFileContents: Record<string, string>
): ContractPackageValidationResult {
  const errors: string[] = [];

  if (manifest.schemaVersion !== HCI_DECLARATION_PACKAGE_SCHEMA_VERSION) {
    errors.push(
      `不支持的 schemaVersion "${manifest.schemaVersion}"；当前支持 ${HCI_DECLARATION_PACKAGE_SCHEMA_VERSION}`
    );
    return { ok: false, errors };
  }

  const artifactEntries = Object.entries(manifest.artifacts) as Array<
    [string, ContractPackageArtifactMeta]
  >;
  artifactEntries.forEach(([name, meta]) => {
    const content = files[meta.fileName];
    if (content === undefined) {
      errors.push(`产物 ${name}（${meta.fileName}）缺失`);
      return;
    }
    const actualHash = digest(canonicalJsonStringify(content));
    if (actualHash !== meta.contentHash) {
      errors.push(
        `产物 ${name}（${meta.fileName}）内容 hash 不一致：期望 ${meta.contentHash}，实际 ${actualHash}`
      );
    }
  });

  // R3-2：身份匹配只能消费 contractCopies 登记且字节校验通过的正文；
  // 未登记的额外合同文件显式拒绝（不得静默忽略，也不得参与身份匹配）。
  const registeredContractTexts: Record<string, string> = {};
  const registeredFiles = new Set(Object.keys(manifest.contractCopies || {}));
  Object.entries(manifest.contractCopies || {}).forEach(([fileName, expectedHash]) => {
    const text = contractFileContents[fileName];
    if (typeof text !== 'string') {
      errors.push(`合同文件 ${fileName} 缺失（contractCopies 声明了它但未提供原文）`);
      return;
    }
    const actualHash = digest(text);
    if (actualHash !== expectedHash) {
      errors.push(
        `合同文件 ${fileName} 字节 hash 不一致：期望 ${expectedHash}，实际 ${actualHash}`
      );
      return;
    }
    registeredContractTexts[fileName] = text;
  });
  Object.keys(contractFileContents || {}).forEach(fileName => {
    if (!registeredFiles.has(fileName)) {
      errors.push(
        `未登记的合同文件 ${fileName} 被随包提供：重导入只接受 contractCopies 登记的合同正文，额外文件一律拒绝`
      );
    }
  });

  // R2-1：引用身份与随包合同正文一致（仅消费已验证的登记正文）
  try {
    assertContractRefsMatchContents(manifest.contractRefs, registeredContractTexts);
  } catch (error) {
    errors.push(String((error as Error).message || error));
  }

  const { bundleHash: _bundle, ...manifestPreImage } = manifest;
  const actualBundleHash = digest(canonicalJsonStringify(manifestPreImage));
  if (actualBundleHash !== manifest.bundleHash) {
    errors.push(
      `bundleHash 不一致：期望 ${manifest.bundleHash}，实际 ${actualBundleHash}`
    );
  }

  return { ok: errors.length === 0, errors };
}

/**
 * 同版本内容漂移检查（AC05 负例）：声明身份（schemaVersion/moduleId/
 * declarationVersion）相同而任一产物内容 hash 或合同 hash 不同 → 拒绝。
 */
export function assertNoSameVersionContentDrift(
  existing: ContractPackageManifest,
  incoming: ContractPackageManifest
): void {
  const sameIdentity =
    existing.schemaVersion === incoming.schemaVersion &&
    existing.moduleId === incoming.moduleId &&
    existing.declarationVersion === incoming.declarationVersion;
  if (!sameIdentity) {
    return;
  }

  const drifted: string[] = [];
  const existingArtifacts = existing.artifacts as Record<string, ContractPackageArtifactMeta>;
  const incomingArtifacts = incoming.artifacts as Record<string, ContractPackageArtifactMeta>;
  Object.keys(existingArtifacts).forEach(name => {
    if (existingArtifacts[name].contentHash !== incomingArtifacts[name]?.contentHash) {
      drifted.push(name);
    }
  });
  Object.keys(existing.contractCopies).forEach(fileName => {
    if (existing.contractCopies[fileName] !== incoming.contractCopies[fileName]) {
      drifted.push(`contract:${fileName}`);
    }
  });

  if (drifted.length > 0) {
    throw new Error(
      `同版本不同内容（content drift）：moduleId=${existing.moduleId} declarationVersion=${existing.declarationVersion} 的产物 ${drifted.join(
        ', '
      )} 与既有版本不一致；声明内容变化必须升版 declarationVersion 后重新导出`
    );
  }
}
