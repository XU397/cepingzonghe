import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';
import type { ChoicePresentationProps } from './presentation';

/**
 * 声明式单选组（hci.choice.single）。
 *
 * 改选保留过程：每次点击记 SELECT_ANSWER，value_before 为先前选中
 * optionId（首次为 null），value_after 为新选项；值按 instanceId 隔离。
 */
export default function DeclarativeSingleChoice({
  instance,
  classNames = {},
  showOptionPrefix = true,
}: {
  instance: InstanceDeclaration;
} & ChoicePresentationProps) {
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
      className={classNames.root ?? styles.declarativeBlock}
      data-declarative-instance={instance.instanceId}
    >
      <legend className={classNames.label ?? styles.fieldLabel}>
        {instance.questionText || instance.fieldId}
        {instance.required && (
          <span className={classNames.requiredMark ?? styles.requiredMark}>*</span>
        )}
      </legend>
      <ul className={classNames.optionList ?? styles.optionList}>
        {options.map(option => {
          const checked = selectedOptionId === option.optionId;
          return (
            <li
              key={option.optionId}
              className={`${classNames.option ?? styles.optionItem} ${checked ? (classNames.optionSelected ?? styles.optionItemChecked) : ''}`}
            >
              <input
                id={`${instance.instanceId}_${option.optionId}`}
                type="radio"
                name={instance.instanceId}
                value={option.optionId}
                aria-label={
                  !showOptionPrefix
                    ? `${option.optionId.replace(/^option_/, '').toUpperCase()}. ${option.label}`
                    : undefined
                }
                checked={checked}
                onChange={() => handleSelect(option.optionId, option.label)}
              />
              <label
                className={classNames.optionLabel ?? styles.optionText}
                htmlFor={`${instance.instanceId}_${option.optionId}`}
              >
                {showOptionPrefix && `${option.optionId.replace(/^option_/, '').toUpperCase()}. `}
                {option.label}
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
