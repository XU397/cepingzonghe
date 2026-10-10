import { canonicalJsonStringify } from './canonicalJson.ts';
import type {
  ComponentDeclaration,
  TaskDeclaration,
} from '../types.ts';

/**
 * 从任务组装声明派生任务级 field/content registry（唯一维护源导出）。
 *
 * 运行时 trace 元数据（registry_version/hash）与合同包中的 registry 产物
 * 均来自本模块，避免同一字段由两仓或两处人工定义。
 * registry_hash = digest(canonicalJson(registry 去掉 registry_hash 字段))。
 */

export type DigestFn = (value: string) => string;

export interface TaskFieldOptionEntry {
  option_index: number;
  label: string;
}

export interface TaskFieldEntry {
  field_role: string;
  required: boolean;
  instance_id: string;
  component_id: string;
  component_version: string;
  question_text?: string;
  options?: Record<string, TaskFieldOptionEntry>;
}

export interface TaskFieldRegistryPage {
  page_index: number;
  page_type: string;
  title: string;
  required_fields: string[];
  fields: Record<string, TaskFieldEntry>;
}

export interface TaskFieldRegistry {
  registry_type: 'field_registry';
  registry_version: string;
  registry_hash: string;
  task_family: string;
  module_id: string;
  declaration_version: string;
  source: TaskDeclaration['source'];
  pages: Record<string, TaskFieldRegistryPage>;
}

export interface TaskContentBlockEntry {
  instance_id: string;
  title?: string;
  body: string;
  materials: string[];
}

export interface TaskContentRegistryPage {
  content_blocks: Record<string, TaskContentBlockEntry>;
}

export interface TaskContentRegistry {
  registry_type: 'content_registry';
  registry_version: string;
  registry_hash: string;
  task_family: string;
  module_id: string;
  declaration_version: string;
  source: TaskDeclaration['source'];
  pages: Record<string, TaskContentRegistryPage>;
}

const FIELD_ROLE_BY_KIND: Record<string, string> = {
  content: 'content_block',
  single_choice: 'radio_group',
  multi_choice: 'checkbox_group',
  text_input: 'text_input',
  experiment: 'experiment_simulation',
  timeline_plan: 'timeline_plan_board',
};

export function computeRegistryHash(
  registry: Omit<TaskFieldRegistry, 'registry_hash'> | Omit<TaskContentRegistry, 'registry_hash'>,
  digest: DigestFn
): string {
  const { registry_hash: _omit, ...preImage } = registry as Record<string, unknown> & {
    registry_hash?: string;
  };
  return digest(canonicalJsonStringify(preImage));
}

export function buildTaskFieldRegistry(
  task: TaskDeclaration,
  components: ComponentDeclaration[],
  digest: DigestFn
): TaskFieldRegistry {
  const componentById = new Map(
    components.map(component => [component.componentId, component])
  );

  const pages: Record<string, TaskFieldRegistryPage> = {};
  task.pages.forEach(page => {
    const fields: Record<string, TaskFieldEntry> = {};
    const requiredFields: string[] = [];
    page.instances.forEach(instance => {
      const component = componentById.get(instance.componentId);
      const fieldRole =
        FIELD_ROLE_BY_KIND[component?.componentKind || ''] || 'unknown';
      if (instance.required) {
        requiredFields.push(instance.fieldId);
      }
      const entry: TaskFieldEntry = {
        field_role: fieldRole,
        required: Boolean(instance.required),
        instance_id: instance.instanceId,
        component_id: instance.componentId,
        component_version: component?.version || 'unknown',
      };
      if (instance.questionText) {
        entry.question_text = instance.questionText;
      }
      if (instance.options && instance.options.length > 0) {
        entry.options = {};
        instance.options.forEach((option, index) => {
          entry.options![option.optionId] = {
            option_index: index + 1,
            label: option.label,
          };
        });
      }
      fields[instance.fieldId] = entry;
    });

    pages[page.pageId] = {
      page_index: page.order,
      page_type: page.pageType,
      title: page.title,
      required_fields: requiredFields,
      fields,
    };
  });

  const registry: Omit<TaskFieldRegistry, 'registry_hash'> = {
    registry_type: 'field_registry',
    registry_version: `${task.moduleId}-field-registry-${task.declarationVersion}`,
    task_family: task.taskFamily,
    module_id: task.moduleId,
    declaration_version: task.declarationVersion,
    source: task.source,
    pages,
  };
  return { ...registry, registry_hash: computeRegistryHash(registry, digest) };
}

export function buildTaskContentRegistry(
  task: TaskDeclaration,
  components: ComponentDeclaration[],
  digest: DigestFn
): TaskContentRegistry {
  const componentById = new Map(
    components.map(component => [component.componentId, component])
  );

  const pages: Record<string, TaskContentRegistryPage> = {};
  task.pages.forEach(page => {
    const contentBlocks: Record<string, TaskContentBlockEntry> = {};
    page.instances.forEach(instance => {
      const component = componentById.get(instance.componentId);
      if (component?.componentKind !== 'content') {
        return;
      }
      contentBlocks[instance.fieldId] = {
        instance_id: instance.instanceId,
        ...(instance.content?.title ? { title: instance.content.title } : {}),
        body: instance.content?.body || '',
        materials: [...(instance.content?.materials || [])],
      };
    });
    pages[page.pageId] = { content_blocks: contentBlocks };
  });

  const registry: Omit<TaskContentRegistry, 'registry_hash'> = {
    registry_type: 'content_registry',
    registry_version: `${task.moduleId}-content-registry-${task.declarationVersion}`,
    task_family: task.taskFamily,
    module_id: task.moduleId,
    declaration_version: task.declarationVersion,
    source: task.source,
    pages,
  };
  return { ...registry, registry_hash: computeRegistryHash(registry, digest) };
}
