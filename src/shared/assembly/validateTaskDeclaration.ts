import {
  SUBMISSION_PAGE_NUMBER_PATTERN,
  type ComponentDeclaration,
  type InstanceDeclaration,
  type PageDeclaration,
  type TaskDeclaration,
  type DeclarationValidationResult,
} from './types.ts';

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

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
    if (isNonEmptyString(instance.fieldId)) {
      if (fieldIds.has(instance.fieldId)) {
        errors.push(
          `page "${page.pageId}" 的 fieldId "${instance.fieldId}" 重复`
        );
      }
      fieldIds.add(instance.fieldId);
    }
    collectInstanceErrors(page, instance, componentById, errors);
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
