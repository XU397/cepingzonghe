import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';

/**
 * 声明式条件筛选（hci.filter.condition，HCI-CP-04）。
 *
 * 机制语义沿用 g4 火车购票 Page10/TicketFilterTable：
 * - 筛选条件（filter.conditions）与候选条目（filter.items，含各列展示值）
 *   均为任务材料，组件只展示；是否符合条件由学生判断——筛选判断本身是
 *   被测行为，组件不做匹配计算；
 * - 学生通过点亮/取消条目前的星标标记筛选结果（可多选）。
 *
 * 采集（hci-common-l2-contract v1.1.0，零新事件族）：CHECKBOX_TOGGLE
 * （question_id=fieldId，option_id=itemId；value_before/value_after 为整组
 * 已选条目 ID 快照）——点亮与取消均保留前后快照，取消不解释为主动放弃。
 *
 * 单一状态源（AC03）：已选条目以 ref 为源（批处理安全），state 仅渲染
 * 镜像；每次变更把 { selectedItemIds } 发布到 AssemblyPageProvider——
 * 最终结构化答案与画面来自同一快照。
 *
 * disabled（提交锁定，CP-03 F3 模式）：禁用期间点亮/取消只读、零学生事件。
 */

export interface ConditionFilterSnapshot {
  selectedItemIds: string[];
}

export default function DeclarativeConditionFilter({
  instance,
  disabled = false,
}: {
  instance: InstanceDeclaration;
  disabled?: boolean;
}) {
  const { pageDeclaration } = useAssemblyPage();
  const scopeKey = `${pageDeclaration.pageId}::${instance.instanceId}::hci.filter.condition@1.0.0`;
  return <ConditionFilterScope key={scopeKey} instance={instance} disabled={disabled} />;
}

function ConditionFilterScope({
  instance,
  disabled,
}: {
  instance: InstanceDeclaration;
  disabled: boolean;
}) {
  const { traceLogger, updateInstanceValue } = useAssemblyPage();
  const instanceId = instance.instanceId;
  const filter = instance.filter!;

  const itemById = useMemo(() => {
    const map = new Map<string, (typeof filter.items)[number]>();
    filter.items.forEach(item => map.set(item.itemId, item));
    return map;
  }, [filter.items]);

  const selectedRef = useRef<string[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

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
      const willBeChecked = !prev.includes(itemId);
      const next = willBeChecked ? [...prev, itemId] : prev.filter(id => id !== itemId);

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
    [disabled, instance.fieldId, instanceId, itemById, publishSnapshot, traceLogger]
  );

  return (
    <section
      className={styles.declarativeBlock}
      data-declarative-instance={instanceId}
      aria-label={instance.questionText || '条件筛选'}
    >
      <legend className={styles.fieldLabel}>
        {instance.questionText || '条件筛选'}
        {instance.required && <span className={styles.requiredMark}>*</span>}
      </legend>

      {filter.conditions && filter.conditions.length > 0 && (
        <div className={styles.filterConditions} data-filter-conditions={instanceId}>
          {filter.conditions.map((condition, index) => (
            <p key={`${instanceId}-condition-${index}`}>{condition}</p>
          ))}
        </div>
      )}

      <div className={styles.filterTableWrap} data-filter-table={instanceId}>
        <table className={styles.filterTable}>
          <thead>
            <tr>
              <th className={styles.filterStarCol} aria-label="选择" />
              {filter.columns.map(column => (
                <th key={column.columnId}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filter.items.map(item => {
              const isSelected = selectedItemIds.includes(item.itemId);
              return (
                <tr
                  key={item.itemId}
                  className={`${styles.filterRow}${isSelected ? ` ${styles.filterRowSelected}` : ''}`}
                  data-filter-row={item.itemId}
                >
                  <td className={styles.filterStarCol}>
                    <button
                      type="button"
                      className={`${styles.filterStarButton}${isSelected ? ` ${styles.filterStarActive}` : ''}`}
                      onClick={() => handleToggle(item.itemId)}
                      aria-pressed={isSelected}
                      aria-label={
                        isSelected ? `取消选择条目 ${item.itemId}` : `选择条目 ${item.itemId}`
                      }
                      data-filter-item={item.itemId}
                      disabled={disabled}
                    >
                      {isSelected ? '★' : '☆'}
                    </button>
                  </td>
                  {filter.columns.map(column => (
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
