import {
  SUBMISSION_PAGE_NUMBER_PATTERN,
  pricingCalcFieldId,
  pricingTotalFieldId,
  routeMileageFieldId,
  type ComponentDeclaration,
  type InstanceDeclaration,
  type PageDeclaration,
  type TaskDeclaration,
  type DeclarationValidationResult,
} from './types.ts';

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/**
 * 实例派生子字段 ID（HCI-CP-04）：route_map 的可编辑里程输入与
 * pricing_input 的计算过程/总价输入会以派生 field 进入任务 registry，
 * 必须与页内其他实例的 fieldId 一起参与唯一性校验。
 *
 * F3 防御：畸形配置（routes 缺失/非数组/含 null 元素）不得在此抛
 * TypeError——只对通过基本形态检查的路线派生，结构错误交由
 * collectInstanceErrors 的结构校验以 {ok:false, errors} 报告。
 */
const derivedSubFieldIds = (
  instance: InstanceDeclaration,
  kind: string | undefined
): string[] => {
  if (kind === 'route_map' && instance.routeMap) {
    if (!Array.isArray(instance.routeMap.routes)) {
      return [];
    }
    return instance.routeMap.routes
      .filter(
        route =>
          route &&
          typeof route === 'object' &&
          route.mileageEditable === true &&
          isNonEmptyString(route.routeId)
      )
      .map(route => routeMileageFieldId(instance.fieldId, route.routeId));
  }
  if (kind === 'pricing_input') {
    return [pricingCalcFieldId(instance.fieldId), pricingTotalFieldId(instance.fieldId)];
  }
  return [];
};

const collectInstanceErrors = (
  page: PageDeclaration,
  instance: InstanceDeclaration,
  componentById: Map<string, ComponentDeclaration>,
  errors: string[]
) => {
  if (!isNonEmptyString(instance.instanceId)) {
    errors.push(`page "${page.pageId}" 含空 instanceId`);
  } else if (instance.instanceId.includes('::')) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 的 instanceId 不得包含作用域分隔符 "::"（页面+实例复合作用域键约定）`
    );
  }
  if (!isNonEmptyString(instance.fieldId)) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 缺少稳定 fieldId`
    );
  }

  const component = componentById.get(instance.componentId);
  if (!component) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 引用了未注册组件 "${instance.componentId}"`
    );
    return;
  }

  const answerProducing =
    component.componentKind === 'single_choice' ||
    component.componentKind === 'multi_choice' ||
    component.componentKind === 'text_input';
  if (instance.required && answerProducing && !isNonEmptyString(instance.questionText)) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 为必答组件但缺少 questionText 答案绑定`
    );
  }

  if (component.componentKind === 'single_choice') {
    const options = instance.options || [];
    if (options.length < 2) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 为 single_choice，至少需要两个 options`
      );
    }
  }
  if (
    (component.componentKind === 'single_choice' ||
      component.componentKind === 'multi_choice') &&
    (instance.options || []).length > 0
  ) {
    const optionIds = new Set<string>();
    (instance.options || []).forEach(option => {
      if (!isNonEmptyString(option.optionId)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 含空 optionId`
        );
        return;
      }
      if (optionIds.has(option.optionId)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 optionId "${option.optionId}" 重复`
        );
      }
      optionIds.add(option.optionId);
    });
  }
  if (component.componentKind === 'content') {
    if (!instance.content || !isNonEmptyString(instance.content.body)) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 为 content 组件但缺少 content.body`
      );
    }
  }

  // 实验模型引用（HCI-CP-02）：experiment 实例必填，其他组件禁止携带
  if (component.componentKind === 'experiment') {
    const modelRef = instance.experimentModel;
    if (!modelRef) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 为 experiment 组件，必须携带 experimentModel 引用（modelId/modelVersion）`
      );
    } else {
      if (!isNonEmptyString(modelRef.modelId)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 experimentModel.modelId 必须为非空字符串`
        );
      }
      if (!isNonEmptyString(modelRef.modelVersion)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 experimentModel.modelVersion 必须为非空字符串`
        );
      }
    }
  } else if (instance.experimentModel !== undefined) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 的组件（${component.componentKind}）不允许携带 experimentModel（仅 experiment 组件可引用任务实验模型）`
    );
  }

  // 时间线方案配置（HCI-CP-03）：timeline_plan 实例必填，其他组件禁止携带；
  // 活动时长与轨道规则来自任务配置（沿用既有任务规则，不重新设计测评）。
  if (component.componentKind === 'timeline_plan') {
    const timeline = instance.timeline;
    if (!timeline) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 为 timeline_plan 组件，必须携带 timeline 配置（items/tracks 来自任务规则）`
      );
    } else {
      if (!Array.isArray(timeline.items) || timeline.items.length === 0) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.items 至少需要一项活动配置`
        );
      } else {
        const itemIds = new Set<string>();
        timeline.items.forEach(item => {
          if (!isNonEmptyString(item?.itemId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.items 含空 itemId`
            );
            return;
          }
          if (itemIds.has(item.itemId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.items itemId "${item.itemId}" 重复`
            );
          }
          itemIds.add(item.itemId);
          if (!isNonEmptyString(item?.label)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.items 项 "${item.itemId}" 缺少非空 label`
            );
          }
          if (
            typeof item?.durationMinutes !== 'number' ||
            !Number.isFinite(item.durationMinutes) ||
            !Number.isInteger(item.durationMinutes) ||
            item.durationMinutes <= 0
          ) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.items 项 "${item.itemId}" 的 durationMinutes 必须为正整数分钟`
            );
          }
          if (typeof item?.orderIndex !== 'number' || !Number.isInteger(item.orderIndex) || item.orderIndex < 1) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.items 项 "${item.itemId}" 的 orderIndex 必须为从 1 起的整数`
            );
          }
        });
      }
      if (!Array.isArray(timeline.tracks) || timeline.tracks.length === 0) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.tracks 至少需要一条轨道配置`
        );
      } else {
        const trackIds = new Set<string>();
        timeline.tracks.forEach(track => {
          if (!isNonEmptyString(track?.trackId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.tracks 含空 trackId`
            );
            return;
          }
          if (trackIds.has(track.trackId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.tracks trackId "${track.trackId}" 重复`
            );
          }
          trackIds.add(track.trackId);
          if (!isNonEmptyString(track?.label)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 timeline.tracks 轨道 "${track.trackId}" 缺少非空 label`
            );
          }
        });
      }
    }
  } else if (instance.timeline !== undefined) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 的组件（${component.componentKind}）不允许携带 timeline 配置（仅 timeline_plan 组件可承载时间线方案）`
    );
  }

  // 地图路线配置（HCI-CP-04）：route_map 实例必填，其他组件禁止携带；
  // 站点/路线/里程是任务材料（沿用既有任务规则，不重新设计测评）。
  if (component.componentKind === 'route_map') {
    const routeMap = instance.routeMap;
    if (!routeMap) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 为 route_map 组件，必须携带 routeMap 配置（stations/routes 来自任务材料）`
      );
    } else {
      const stationIds = new Set<string>();
      if (!Array.isArray(routeMap.stations) || routeMap.stations.length === 0) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.stations 至少需要一个站点`
        );
      } else {
        routeMap.stations.forEach(station => {
          if (!isNonEmptyString(station?.stationId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.stations 含空 stationId`
            );
            return;
          }
          if (stationIds.has(station.stationId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.stations stationId "${station.stationId}" 重复`
            );
          }
          stationIds.add(station.stationId);
          if (!isNonEmptyString(station?.name)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.stations 站点 "${station.stationId}" 缺少非空 name`
            );
          }
          if (
            !isFiniteNumber(station?.x) ||
            !isFiniteNumber(station?.y) ||
            station.x < 0 ||
            station.x > 100 ||
            station.y < 0 ||
            station.y > 100
          ) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.stations 站点 "${station.stationId}" 的 x/y 必须是 0-100 的数字（地图百分比坐标）`
            );
          }
        });
      }
      if (!Array.isArray(routeMap.routes) || routeMap.routes.length === 0) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 至少需要一条路线`
        );
      } else {
        const routeIds = new Set<string>();
        routeMap.routes.forEach(route => {
          if (!isNonEmptyString(route?.routeId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 含空 routeId`
            );
            return;
          }
          if (routeIds.has(route.routeId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes routeId "${route.routeId}" 重复`
            );
          }
          routeIds.add(route.routeId);
          if (!isNonEmptyString(route?.name)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 路线 "${route.routeId}" 缺少非空 name`
            );
          }
          if (!Array.isArray(route?.path) || route.path.length < 2) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 路线 "${route.routeId}" 的 path 至少包含两个站点`
            );
          } else {
            route.path.forEach(stationId => {
              if (!stationIds.has(stationId)) {
                errors.push(
                  `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 路线 "${route.routeId}" 的 path 引用了不存在的站点 "${stationId}"`
                );
              }
            });
          }
          if (
            !Array.isArray(route?.segments) ||
            route.segments.length !== (route.path?.length ?? 0) - 1
          ) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 路线 "${route.routeId}" 的 segments 数量必须等于 path 段数（path.length - 1）`
            );
          } else if (!route.segments.every(segment => isFiniteNumber(segment) && segment > 0)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 路线 "${route.routeId}" 的 segments 各段必须为正数`
            );
          }
          if (!isFiniteNumber(route?.totalDistance) || route.totalDistance <= 0) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 路线 "${route.routeId}" 的 totalDistance 必须为正数`
            );
          }
          if (route?.mileageEditable !== undefined && typeof route.mileageEditable !== 'boolean') {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 routeMap.routes 路线 "${route.routeId}" 的 mileageEditable 必须为布尔值`
            );
          }
        });
      }
    }
  } else if (instance.routeMap !== undefined) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 的组件（${component.componentKind}）不允许携带 routeMap 配置（仅 route_map 组件可承载地图路线）`
    );
  }

  // 条件筛选配置（HCI-CP-04）：condition_filter 实例必填，其他组件禁止携带；
  // 筛选条件与候选条目是任务材料，是否符合由学生判断（组件不计算匹配）。
  if (component.componentKind === 'condition_filter') {
    const filter = instance.filter;
    if (!filter) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 为 condition_filter 组件，必须携带 filter 配置（columns/items 来自任务材料）`
      );
    } else {
      const columnIds = new Set<string>();
      if (!Array.isArray(filter.columns) || filter.columns.length === 0) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.columns 至少需要一列`
        );
      } else {
        filter.columns.forEach(column => {
          if (!isNonEmptyString(column?.columnId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.columns 含空 columnId`
            );
            return;
          }
          if (columnIds.has(column.columnId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.columns columnId "${column.columnId}" 重复`
            );
          }
          columnIds.add(column.columnId);
          if (!isNonEmptyString(column?.label)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.columns 列 "${column.columnId}" 缺少非空 label`
            );
          }
        });
      }
      if (!Array.isArray(filter.items) || filter.items.length === 0) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.items 至少需要一个候选条目`
        );
      } else {
        const itemIds = new Set<string>();
        filter.items.forEach(item => {
          if (!isNonEmptyString(item?.itemId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.items 含空 itemId`
            );
            return;
          }
          if (itemIds.has(item.itemId)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.items itemId "${item.itemId}" 重复`
            );
          }
          itemIds.add(item.itemId);
          if (!isNonEmptyString(item?.displayName)) {
            errors.push(
              `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.items 条目 "${item.itemId}" 缺少非空 displayName`
            );
          }
          columnIds.forEach(columnId => {
            const value = item?.columnValues?.[columnId];
            if (typeof value !== 'string') {
              errors.push(
                `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.items 条目 "${item.itemId}" 缺少列 ${columnId} 的展示值`
              );
            }
          });
        });
      }
      if (filter.conditions !== undefined) {
        if (!Array.isArray(filter.conditions)) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.conditions 必须是字符串数组`
          );
        } else {
          filter.conditions.forEach(condition => {
            if (!isNonEmptyString(condition)) {
              errors.push(
                `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.conditions 每条必须为非空字符串`
              );
            }
          });
        }
      }
      if (
        filter.selectionMode !== undefined &&
        filter.selectionMode !== 'single' &&
        filter.selectionMode !== 'multiple'
      ) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.selectionMode 必须是 'single' 或 'multiple'（默认 'multiple'）`
        );
      }
      // 呈现层 aria 模板（HCI-CP-10 修复轮 F2）：非空字符串 + 占位符齐全
      if (filter.selectAriaLabel !== undefined) {
        if (!isNonEmptyString(filter.selectAriaLabel)) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.selectAriaLabel 必须为非空字符串`
          );
        } else if (!filter.selectAriaLabel.includes('{itemId}')) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.selectAriaLabel 须含 {itemId} 占位符`
          );
        }
      }
      if (filter.unselectAriaLabel !== undefined) {
        if (!isNonEmptyString(filter.unselectAriaLabel)) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.unselectAriaLabel 必须为非空字符串`
          );
        } else if (!filter.unselectAriaLabel.includes('{itemId}')) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.unselectAriaLabel 须含 {itemId} 占位符`
          );
        }
      }
      if (
        filter.selectionColumnAriaLabel !== undefined &&
        !isNonEmptyString(filter.selectionColumnAriaLabel)
      ) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 filter.selectionColumnAriaLabel 必须为非空字符串`
        );
      }
    }
  } else if (instance.filter !== undefined) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 的组件（${component.componentKind}）不允许携带 filter 配置（仅 condition_filter 组件可承载条件筛选）`
    );
  }

  // 计价键盘配置（HCI-CP-04）：pricing_input 实例可选覆盖，其他组件禁止携带；
  // 默认沿用 g4 原键盘布局与按键追加/回车换行规则，组件不新增修正键。
  if (component.componentKind === 'pricing_input') {
    const pricing = instance.pricing;
    if (pricing !== undefined) {
      if (pricing.layout !== undefined) {
        const layout = pricing.layout;
        const layoutInvalid =
          !Array.isArray(layout) ||
          layout.length === 0 ||
          layout.some(row => !Array.isArray(row) || row.length === 0 || row.some(key => !isNonEmptyString(key)));
        if (layoutInvalid) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 pricing.layout 必须为非空二维按键数组（每行至少一个非空按键文本）`
          );
        }
      }
      if (pricing.totalLabel !== undefined && !isNonEmptyString(pricing.totalLabel)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 pricing.totalLabel 必须为非空字符串`
        );
      }
      if (pricing.unitLabel !== undefined && !isNonEmptyString(pricing.unitLabel)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 pricing.unitLabel 必须为非空字符串`
        );
      }
      // 呈现层 aria/占位模板（HCI-CP-10 修复轮 F2）：非空字符串 + 占位符齐全
      if (pricing.keyAriaLabel !== undefined) {
        if (!isNonEmptyString(pricing.keyAriaLabel)) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 pricing.keyAriaLabel 必须为非空字符串`
          );
        } else if (!pricing.keyAriaLabel.includes('{key}')) {
          errors.push(
            `page "${page.pageId}" 实例 "${instance.instanceId}" 的 pricing.keyAriaLabel 须含 {key} 占位符`
          );
        }
      }
      if (pricing.calcPlaceholder !== undefined && !isNonEmptyString(pricing.calcPlaceholder)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 pricing.calcPlaceholder 必须为非空字符串`
        );
      }
    }
  } else if (instance.pricing !== undefined) {
    errors.push(
      `page "${page.pageId}" 实例 "${instance.instanceId}" 的组件（${component.componentKind}）不允许携带 pricing 配置（仅 pricing_input 组件可承载计价键盘）`
    );
  }

  // 实例可见/可操作条件与实例关系：出现即校验结构
  (['visibleWhen', 'enabledWhen'] as const).forEach(conditionKey => {
    const condition = instance[conditionKey];
    if (condition !== undefined) {
      if (!isNonEmptyString(condition?.type)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 ${conditionKey} 缺少非空 type`
        );
      }
    }
  });
  // 呈现约束（HCI-CP-05 F3；R3-3 收紧）：出现即校验结构与类型
  // （整数/布尔），畸形以 errors 报告不抛异常
  const presentation = instance.presentation;
  if (presentation !== undefined) {
    if (!presentation || typeof presentation !== 'object' || Array.isArray(presentation)) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 的 presentation 必须为对象`
      );
    } else {
      if (
        presentation.multiline !== undefined &&
        typeof presentation.multiline !== 'boolean'
      ) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 presentation.multiline 必须为布尔值`
        );
      }
      if (
        presentation.rows !== undefined &&
        (!Number.isInteger(presentation.rows) || presentation.rows < 1)
      ) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 presentation.rows 必须为正整数`
        );
      }
      if (
        presentation.maxLength !== undefined &&
        (!Number.isInteger(presentation.maxLength) || presentation.maxLength < 1)
      ) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 presentation.maxLength 必须为正整数`
        );
      }
      if (
        presentation.runLabel !== undefined &&
        (typeof presentation.runLabel !== 'string' || presentation.runLabel.trim().length === 0)
      ) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 presentation.runLabel 必须为非空字符串`
        );
      }
    }
  }
  (instance.relations || []).forEach(relation => {
    if (!isNonEmptyString(relation?.kind)) {
      errors.push(
        `page "${page.pageId}" 实例 "${instance.instanceId}" 含缺少 kind 的 relation`
      );
    }
  });
};

const collectRelationTargetErrors = (page: PageDeclaration, errors: string[]) => {
  const instanceIds = new Set(
    (page.instances || [])
      .map(instance => instance.instanceId)
      .filter(isNonEmptyString)
  );
  (page.instances || []).forEach(instance => {
    (instance.relations || []).forEach(relation => {
      if (!instanceIds.has(relation.toInstanceId)) {
        errors.push(
          `page "${page.pageId}" 实例 "${instance.instanceId}" 的 relation 指向同页不存在的实例 "${relation.toInstanceId}"`
        );
      }
    });
  });
};

const collectPageErrors = (
  page: PageDeclaration,
  componentById: Map<string, ComponentDeclaration>,
  errors: string[]
) => {
  if (!isNonEmptyString(page.pageId)) {
    errors.push('存在空 pageId');
  } else if (SUBMISSION_PAGE_NUMBER_PATTERN.test(page.pageId)) {
    errors.push(
      `pageId "${page.pageId}" 使用了提交页码形态；稳定逻辑页 ID 必须与提交页码（mapping/helper 生成）区分`
    );
  } else if (page.pageId.includes('::')) {
    // R2b：AssemblyPageProvider 以 "pageId::instanceId" 复合键存储值快照作用域
    errors.push(
      `pageId "${page.pageId}" 不得包含作用域分隔符 "::"（页面+实例复合作用域键约定）`
    );
  }
  if (!isNonEmptyString(page.pageType)) {
    errors.push(`page "${page.pageId}" 缺少 pageType`);
  }
  if (!isNonEmptyString(page.title)) {
    errors.push(`page "${page.pageId}" 缺少 title`);
  }

  const instanceIds = new Set<string>();
  const fieldIds = new Set<string>();
  (page.instances || []).forEach(instance => {
    if (isNonEmptyString(instance.instanceId)) {
      if (instanceIds.has(instance.instanceId)) {
        errors.push(
          `page "${page.pageId}" 的 instanceId "${instance.instanceId}" 重复`
        );
      }
      instanceIds.add(instance.instanceId);
    }
    const componentForInstance = componentById.get(instance.componentId);
    // F3：先结构校验（collectInstanceErrors 对畸形配置以 errors 报告、不抛异常），
    // 再做派生子字段的唯一性登记——派生只消费通过基本形态检查的配置。
    collectInstanceErrors(page, instance, componentById, errors);
    const claimedFieldIds = [
      ...(isNonEmptyString(instance.fieldId) ? [instance.fieldId] : []),
      ...derivedSubFieldIds(instance, componentForInstance?.componentKind),
    ];
    claimedFieldIds.forEach(fieldId => {
      if (fieldIds.has(fieldId)) {
        errors.push(`page "${page.pageId}" 的 fieldId "${fieldId}" 重复`);
      }
      fieldIds.add(fieldId);
    });
  });
  collectRelationTargetErrors(page, errors);

  const factIds = new Set<string>();
  (page.facts || []).forEach(fact => {
    if (!isNonEmptyString(fact.id)) {
      errors.push(`page "${page.pageId}" 含空 fact id`);
      return;
    }
    if (factIds.has(fact.id)) {
      errors.push(`page "${page.pageId}" 的事实 id "${fact.id}" 重复`);
    }
    factIds.add(fact.id);
  });
};

/**
 * 校验任务组装声明的结构完整性。
 *
 * 覆盖：模块身份、页面身份与顺序、逻辑页 ID 与提交页码区分、
 * 页内实例/字段/选项唯一性、组件引用存在性、必答绑定与 content 语义。
 */
export function validateTaskDeclaration(
  task: TaskDeclaration,
  components: ComponentDeclaration[]
): DeclarationValidationResult {
  const errors: string[] = [];
  const componentById = new Map(
    (components || []).map(component => [component.componentId, component])
  );

  if (!isNonEmptyString(task.moduleId)) {
    errors.push('任务声明缺少 moduleId');
  }
  if (!isNonEmptyString(task.declarationVersion)) {
    errors.push('任务声明缺少 declarationVersion');
  }
  if (!isNonEmptyString(task.taskFamily)) {
    errors.push('任务声明缺少 taskFamily');
  }
  if (!Array.isArray(task.pages) || task.pages.length === 0) {
    errors.push('任务声明 pages 不能为空');
    return { ok: false, errors };
  }
  if (!Array.isArray(task.contractRefs) || task.contractRefs.length === 0) {
    errors.push('任务声明必须声明至少一条 contractRefs（绑定的 L2 合同）');
  }
  if (!task.source || !isNonEmptyString(task.source.repo) || !isNonEmptyString(task.source.path)) {
    errors.push('任务声明缺少 source 来源信息（repo/path）');
  }

  const pageIds = new Set<string>();
  const orders: number[] = [];
  task.pages.forEach(page => {
    if (isNonEmptyString(page.pageId)) {
      if (pageIds.has(page.pageId)) {
        errors.push(`pageId "${page.pageId}" 重复`);
      }
      pageIds.add(page.pageId);
    }
    if (typeof page.order === 'number' && Number.isInteger(page.order)) {
      orders.push(page.order);
    } else {
      errors.push(`page "${page.pageId}" 的 order 必须是整数`);
    }
    collectPageErrors(page, componentById, errors);
  });

  const sortedOrders = [...orders].sort((a, b) => a - b);
  const hasDuplicateOrder = sortedOrders.some((order, index) => order === sortedOrders[index + 1]);
  const hasNonPositiveOrder = sortedOrders.some(order => order < 1);
  const hasOrderGap = sortedOrders.some((order, index) => index > 0 && order !== sortedOrders[index - 1] + 1);
  if (hasDuplicateOrder) {
    errors.push('任务声明存在重复的页面 order');
  }
  if (hasNonPositiveOrder) {
    errors.push('任务声明页面 order 必须从 1 开始');
  }
  if (!hasDuplicateOrder && hasOrderGap) {
    errors.push('任务声明页面 order 必须连续递增');
  }

  return { ok: errors.length === 0, errors };
}
