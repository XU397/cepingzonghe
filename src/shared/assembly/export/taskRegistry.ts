import { canonicalJsonStringify } from './canonicalJson.ts';
import {
  pricingCalcFieldId,
  pricingTotalFieldId,
  routeMileageFieldId,
  type ComponentDeclaration,
  type TaskDeclaration,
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
  route_map: 'route_map',
  condition_filter: 'condition_filter',
  pricing_input: 'pricing_input',
};

/** route_map 可编辑里程输入的派生子字段角色 */
const ROUTE_MILEAGE_FIELD_ROLE = 'route_mileage_input';
/** pricing_input 计算过程/总价输入的派生子字段角色 */
const PRICING_CALC_FIELD_ROLE = 'pricing_calc_input';
const PRICING_TOTAL_FIELD_ROLE = 'pricing_total_input';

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
      // HCI-CP-04：route_map 的路线与 condition_filter 的候选条目按选项注册
      // （SELECT_ANSWER/CHECKBOX_TOGGLE 的 option_id 可被校验器定位）。
      if (component?.componentKind === 'route_map' && instance.routeMap) {
        if (instance.routeMap.routes.length > 0) {
          entry.options = {};
          instance.routeMap.routes.forEach((route, index) => {
            entry.options![route.routeId] = {
              option_index: index + 1,
              label: route.name,
            };
          });
        }
      } else if (component?.componentKind === 'condition_filter' && instance.filter) {
        if (instance.filter.items.length > 0) {
          entry.options = {};
          instance.filter.items.forEach((item, index) => {
            entry.options![item.itemId] = {
              option_index: index + 1,
              label: item.displayName,
            };
          });
        }
      } else if (instance.options && instance.options.length > 0) {
        entry.options = {};
        instance.options.forEach((option, index) => {
          entry.options![option.optionId] = {
            option_index: index + 1,
            label: option.label,
          };
        });
      }
      fields[instance.fieldId] = entry;

      // HCI-CP-04 派生子字段：route_map 的可编辑里程输入与 pricing_input 的
      // 计算过程/总价输入以派生 field_id 进入 registry（TEXT 事件可定位、
      // 校验器可注册）。子字段不承担必答（任务必答绑定在主字段上）。
      if (component?.componentKind === 'route_map' && instance.routeMap) {
        instance.routeMap.routes
          .filter(route => route.mileageEditable)
          .forEach(route => {
            fields[routeMileageFieldId(instance.fieldId, route.routeId)] = {
              field_role: ROUTE_MILEAGE_FIELD_ROLE,
              required: false,
              instance_id: instance.instanceId,
              component_id: instance.componentId,
              component_version: component?.version || 'unknown',
            };
          });
      }
      if (component?.componentKind === 'pricing_input') {
        fields[pricingCalcFieldId(instance.fieldId)] = {
          field_role: PRICING_CALC_FIELD_ROLE,
          required: false,
          instance_id: instance.instanceId,
          component_id: instance.componentId,
          component_version: component?.version || 'unknown',
        };
        fields[pricingTotalFieldId(instance.fieldId)] = {
          field_role: PRICING_TOTAL_FIELD_ROLE,
          required: false,
          instance_id: instance.instanceId,
          component_id: instance.componentId,
          component_version: component?.version || 'unknown',
        };
      }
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
