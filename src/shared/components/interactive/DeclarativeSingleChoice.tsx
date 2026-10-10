import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';

/**
 * 声明式单选组（hci.choice.single）。
 *
 * 改选保留过程：每次点击记 SELECT_ANSWER，value_before 为先前选中
 * optionId（首次为 null），value_after 为新选项；值按 instanceId 隔离。
 */
export default function DeclarativeSingleChoice({
  instance,
}: {
  instance: InstanceDeclaration;
}) {
  const { traceLogger, getInstanceValue, updateInstanceValue } = useAssemblyPage();
  const currentValue = getInstanceValue(instance.instanceId);
  const selectedOptionId = typeof currentValue === 'string' ? currentValue : '';
  const options = instance.options || [];

  const handleSelect = (optionId: string, optionLabel: string) => {
    traceLogger?.selectAnswer({
      questionId: instance.fieldId,
      optionId,
      optionText: optionLabel,
      valueBefore: selectedOptionId || null,
      targetId: instance.instanceId,
      metadata: { actor: 'student' },
    });
    updateInstanceValue(instance.instanceId, optionId);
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
          const checked = selectedOptionId === option.optionId;
          return (
            <li
              key={option.optionId}
              className={`${styles.optionItem} ${checked ? styles.optionItemChecked : ''}`}
            >
              <input
                id={`${instance.instanceId}_${option.optionId}`}
                type="radio"
                name={instance.instanceId}
                value={option.optionId}
                checked={checked}
                onChange={() => handleSelect(option.optionId, option.label)}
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
