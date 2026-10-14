import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';

/**
 * 声明式多选组（hci.choice.multi）。
 *
 * 勾选与取消均记 CHECKBOX_TOGGLE：value_before/value_after 为整组已选
 * optionId 快照，取消过程可追溯，不把取消解释为主动放弃或操作错误。
 */
export default function DeclarativeMultiChoice({
  instance,
}: {
  instance: InstanceDeclaration;
}) {
  const { traceLogger, getInstanceValue, updateInstanceValue } = useAssemblyPage();
  const currentValue = getInstanceValue(instance.instanceId);
  const selectedOptionIds = Array.isArray(currentValue)
    ? (currentValue as string[])
    : [];
  const options = instance.options || [];

  const handleToggle = (optionId: string, optionLabel: string) => {
    const willBeChecked = !selectedOptionIds.includes(optionId);
    const nextSelected = willBeChecked
      ? [...selectedOptionIds, optionId]
      : selectedOptionIds.filter(id => id !== optionId);

    traceLogger?.emit(
      'CHECKBOX_TOGGLE',
      {
        field_id: instance.fieldId,
        question_id: instance.fieldId,
        option_id: optionId,
        value_before: [...selectedOptionIds],
        value_after: nextSelected,
      },
      {
        targetId: `${instance.instanceId}_${optionId}`,
        targetType: 'checkbox',
        metadata: {
          actor: 'student',
          option_label: optionLabel,
          checked: willBeChecked,
        },
      }
    );
    updateInstanceValue(instance.instanceId, nextSelected);
  };

  return (
    <fieldset
      className={styles.declarativeBlock}
      data-declarative-instance={instance.instanceId}
    >
      <legend className={styles.fieldLabel}>
        {instance.questionText || instance.fieldId}
        {instance.required && <span className={styles.requiredMark}>*</span>}
      </legend>
      <ul className={styles.optionList}>
        {options.map(option => {
          const checked = selectedOptionIds.includes(option.optionId);
          return (
            <li
              key={option.optionId}
              className={`${styles.optionItem} ${checked ? styles.optionItemChecked : ''}`}
            >
              <input
                id={`${instance.instanceId}_${option.optionId}`}
                type="checkbox"
                name={instance.instanceId}
                value={option.optionId}
                checked={checked}
                onChange={() => handleToggle(option.optionId, option.label)}
              />
              <label
                className={styles.optionText}
                htmlFor={`${instance.instanceId}_${option.optionId}`}
              >
                {option.optionId.replace(/^option_/, '').toUpperCase()}. {option.label}
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
