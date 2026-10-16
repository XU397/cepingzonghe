import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';
import type { MechanismClassNames } from './presentation';

/**
 * 声明式条件筛选（hci.filter.condition，HCI-CP-04）。
 *
 * 机制语义沿用 g4 火车购票：
 * - 筛选条件（filter.conditions）与候选条目（filter.items，含各列展示值）
 *   均为任务材料，组件只展示；是否符合条件由学生判断——筛选判断本身是
 *   被测行为，组件不做匹配计算；
 * - selectionMode='multiple'（默认，g4 Page10 语义）：点亮/取消星标标记
 *   筛选结果（可多选）；点亮与取消均记 CHECKBOX_TOGGLE（整组前后快照）；
 * - selectionMode='single'（F1 修复轮，g4 Page11 推荐车次语义）：单值选择——
 *   点亮另一条目**替换**当前选择（SELECT_ANSWER，value_before=先前条目），
 *   重复点击当前条目**保持选中**（如实记录 value_before=value_after）；
 *   单选无取消路径（与 g4 Page11 一致）。
 *
 * 采集（hci-common-l2-contract v1.1.0，零新事件族）：
 * - multiple：CHECKBOX_TOGGLE（question_id=fieldId，option_id=itemId；
 *   value_before/value_after 为整组已选条目 ID 快照）——点亮与取消均保留
 *   前后快照，取消不解释为主动放弃；
 * - single：SELECT_ANSWER（question_id=fieldId，option_id=itemId；
 *   value_before=先前选中条目 ID 或 null，value_after=新条目 ID）。
 *
 * 单一状态源（AC03）：已选条目以 ref 为源（批处理安全），state 仅渲染
 * 镜像；每次变更把 { selectedItemIds } 发布到 AssemblyPageProvider——
 * 最终结构化答案与画面来自同一快照（单选模式下数组至多一项）。
 *
 * disabled（提交锁定，CP-03 F3 模式）：禁用期间点亮/取消只读、零学生事件。
 *
 * initialSelectedItemIds（呈现层恢复 props，HCI-CP-10）：可选，默认
 * undefined 行为与引入前完全一致（首渲染空选择）。提供时首渲染种子化
 * 已选条目（恢复不是学生操作、零事件，挂载种子化快照含恢复值）——
 * 与 RouteMap initialMileages（CP-08）/TimelinePlanBoard initialPlacements
 * （CP-09）同族边界论证：恢复是呈现层关注点，不进组件声明、不影响
 * 采集语义与值结构（七既有模块 bundleHash 复现为零身份影响实证）。
 */

export interface ConditionFilterSnapshot {
  selectedItemIds: string[];
}

export default function DeclarativeConditionFilter({
  instance,
  disabled = false,
  initialSelectedItemIds,
  classNames,
}: {
  instance: InstanceDeclaration;
  disabled?: boolean;
  classNames?: MechanismClassNames;
  initialSelectedItemIds?: string[];
}) {
  const { pageDeclaration } = useAssemblyPage();
  const scopeKey = `${pageDeclaration.pageId}::${instance.instanceId}::hci.filter.condition@1.0.0`;
  return (
    <ConditionFilterScope
      key={scopeKey}
      instance={instance}
      disabled={disabled}
      initialSelectedItemIds={initialSelectedItemIds}
      classNames={classNames}
    />
  );
}

function ConditionFilterScope({
  instance,
  disabled,
  initialSelectedItemIds,
  classNames = {},
}: {
  instance: InstanceDeclaration;
  disabled: boolean;
  classNames?: MechanismClassNames;
  initialSelectedItemIds?: string[];
}) {
  const { traceLogger, updateInstanceValue } = useAssemblyPage();
  const instanceId = instance.instanceId;
  const filter = instance.filter!;

  // HCI-CP-10 修复轮 F2：星标 aria 文案可由任务声明显式覆盖（未声明时保留
  // 共享默认值供其他模块；g4 实例传入声明值——文案随任务身份）
  const itemAriaLabel = useCallback(
    (itemId: string, isSelected: boolean) => {
      if (filter.selectionMode === 'single') {
        // 单选：点击已选条目保持选中（无取消路径），不消费取消模板
        return (filter.selectAriaLabel ?? '选择条目 {itemId}').replaceAll('{itemId}', itemId);
      }
      return isSelected
        ? (filter.unselectAriaLabel ?? '取消选择条目 {itemId}').replaceAll('{itemId}', itemId)
        : (filter.selectAriaLabel ?? '选择条目 {itemId}').replaceAll('{itemId}', itemId);
    },
    [filter.selectionMode, filter.selectAriaLabel, filter.unselectAriaLabel]
  );
  const selectionColumnAriaLabel = filter.selectionColumnAriaLabel ?? '选择';

  const itemById = useMemo(() => {
    const map = new Map<string, (typeof filter.items)[number]>();
    filter.items.forEach((item) => map.set(item.itemId, item));
    return map;
  }, [filter.items]);

  // 恢复值首渲染种子化（initialSelectedItemIds 默认 undefined → 空选择，
  // 行为与引入前一致；ref 为源、state 仅镜像——CP-02 F1 纪律）
  const restoredSelected = Array.isArray(initialSelectedItemIds) ? [...initialSelectedItemIds] : [];
  const selectedRef = useRef<string[]>(restoredSelected);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>(restoredSelected);

  const publishSnapshot = useCallback(
    (next: string[]) => {
      const snapshot: ConditionFilterSnapshot = { selectedItemIds: [...next] };
      updateInstanceValue(instanceId, snapshot);
    },
    [instanceId, updateInstanceValue]
  );

  /** 挂载即种子化初始快照（系统呈现不产生学生事件；keyed 重挂后自动重置） */
  useEffect(() => {
    publishSnapshot(selectedRef.current);
    // 仅挂载一次（keyed 重挂即新作用域）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggle = useCallback(
    (itemId: string) => {
      if (disabled) {
        return;
      }
      const item = itemById.get(itemId);
      const prev = [...selectedRef.current];

      if (filter.selectionMode === 'single') {
        // F1（g4 Page11 推荐车次语义）：选另一条目替换；重复点击当前条目
        // 保持选中（如实记录 value_before=value_after）；单选无取消路径。
        traceLogger?.selectAnswer({
          questionId: instance.fieldId,
          optionId: itemId,
          optionText: item?.displayName ?? itemId,
          valueBefore: prev[0] ?? null,
          targetId: `${instanceId}_${itemId}`,
          metadata: { actor: 'student', source_instance_id: instanceId },
        });
        selectedRef.current = [itemId];
        setSelectedItemIds([itemId]);
        publishSnapshot([itemId]);
        return;
      }

      const willBeChecked = !prev.includes(itemId);
      const next = willBeChecked ? [...prev, itemId] : prev.filter((id) => id !== itemId);

      traceLogger?.emit(
        'CHECKBOX_TOGGLE',
        {
          field_id: instance.fieldId,
          question_id: instance.fieldId,
          option_id: itemId,
          value_before: prev,
          value_after: next,
        },
        {
          targetId: `${instanceId}_${itemId}`,
          targetType: 'checkbox',
          metadata: {
            actor: 'student',
            source_instance_id: instanceId,
            item_label: item?.displayName ?? itemId,
            checked: willBeChecked,
          },
        }
      );
      selectedRef.current = next;
      setSelectedItemIds(next);
      publishSnapshot(next);
    },
    [
      disabled,
      filter.selectionMode,
      instance.fieldId,
      instanceId,
      itemById,
      publishSnapshot,
      traceLogger,
    ]
  );

  return (
    <section
      className={classNames.declarativeBlock ?? styles.declarativeBlock}
      data-declarative-instance={instanceId}
      aria-label={instance.questionText || '条件筛选'}
    >
      <legend className={classNames.fieldLabel ?? styles.fieldLabel}>
        {instance.questionText || '条件筛选'}
        {instance.required && (
          <span className={classNames.requiredMark ?? styles.requiredMark}>*</span>
        )}
      </legend>

      {filter.conditions && filter.conditions.length > 0 && (
        <div
          className={classNames.filterConditions ?? styles.filterConditions}
          data-filter-conditions={instanceId}
        >
          {filter.conditions.map((condition, index) => (
            <p key={`${instanceId}-condition-${index}`}>{condition}</p>
          ))}
        </div>
      )}

      <div
        className={classNames.filterTableWrap ?? styles.filterTableWrap}
        data-filter-table={instanceId}
      >
        <table className={classNames.filterTable ?? styles.filterTable}>
          <thead>
            <tr>
              <th
                className={classNames.filterStarCol ?? styles.filterStarCol}
                aria-label={selectionColumnAriaLabel}
              />
              {filter.columns.map((column) => (
                <th key={column.columnId}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filter.items.map((item) => {
              const isSelected = selectedItemIds.includes(item.itemId);
              return (
                <tr
                  key={item.itemId}
                  className={`${classNames.filterRow ?? styles.filterRow}${isSelected ? ` ${classNames.filterRowSelected ?? styles.filterRowSelected}` : ''}`}
                  data-filter-row={item.itemId}
                >
                  <td className={classNames.filterStarCol ?? styles.filterStarCol}>
                    <button
                      type="button"
                      className={`${classNames.filterStarButton ?? styles.filterStarButton}${isSelected ? ` ${classNames.filterStarActive ?? styles.filterStarActive}` : ''}`}
                      onClick={() => handleToggle(item.itemId)}
                      aria-pressed={isSelected}
                      aria-label={itemAriaLabel(item.itemId, isSelected)}
                      data-filter-item={item.itemId}
                      disabled={disabled}
                    >
                      {isSelected ? '★' : '☆'}
                    </button>
                  </td>
                  {filter.columns.map((column) => (
                    <td key={column.columnId}>{item.columnValues[column.columnId]}</td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
