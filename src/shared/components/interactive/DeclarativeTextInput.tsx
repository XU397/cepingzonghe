import { useCallback, useEffect, useRef, useState, type ReactNode, type ChangeEvent } from 'react';
import { createTextEventCollector } from '@shared/services/submission/trace/collectors/text';
import {
  TEXT_DEBOUNCE_MS,
  TEXT_THROTTLE_CHAR_DELTA,
} from '@shared/services/submission/trace/contracts';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';
import type { FieldClassNames } from './presentation';

/**
 * 声明式文本输入（hci.text.input）。
 *
 * 复用既有 createTextEventCollector 语义：
 * - 输入法 composition 期间不落 TEXT_CHANGE；
 * - 按 debounce/字符增量合并，不逐字上报；
 * - blur / 提交 flush / 卸载 dispose 均补齐收尾。
 *
 * 呈现层可选 props（HCI-CP-05 真实模块迁移）：multiline/rows/maxLength
 * 只影响输入控件形态与浏览器级长度约束，不改变采集语义、值结构与
 * 组件声明（configKeys/版本不变，任务包身份不受影响）；调用方按任务
 * 原有呈现规则提供（如 banana Q1 多行 200 字上限）。
 */
export interface DeclarativeTextInputProps {
  instance: InstanceDeclaration;
  /** 多行文本（textarea）；默认单行 input */
  multiline?: boolean;
  /** multiline 时的可视行数 */
  rows?: number;
  /** 浏览器级最大长度（任务原有字数上限规则） */
  maxLength?: number;
  /** Named visual slots; defaults keep the shared appearance. */
  classNames?: FieldClassNames;
  showCharacterCount?: boolean;
  /** Visible label slot; the declared question remains the input's accessible name. */
  labelContent?: ReactNode;
}

export default function DeclarativeTextInput({
  instance,
  multiline = false,
  rows,
  maxLength,
  classNames = {},
  showCharacterCount = false,
  labelContent,
}: DeclarativeTextInputProps) {
  const { traceLogger, getInstanceValue, updateInstanceValue, registerFlush } = useAssemblyPage();

  const initialValue = String(getInstanceValue(instance.instanceId) ?? instance.initialText ?? '');
  const [text, setText] = useState(initialValue);

  const collectorRef = useRef<ReturnType<typeof createTextEventCollector> | null>(null);

  const getCollector = useCallback(() => {
    if (!traceLogger) {
      return null;
    }
    if (!collectorRef.current) {
      collectorRef.current = createTextEventCollector({
        fieldId: instance.fieldId,
        logger: {
          textFocus: (fieldId, valueBefore) =>
            traceLogger.textFocus(fieldId, valueBefore, { actor: 'student' }),
          textChange: (fieldId, valueBefore, valueAfter, metadata) =>
            traceLogger.textChange(fieldId, valueBefore, valueAfter, {
              actor: 'student',
              ...(metadata || {}),
            }),
          textBlur: (fieldId, valueBefore, valueAfter, metadata) =>
            traceLogger.textBlur(fieldId, valueBefore, valueAfter, {
              actor: 'student',
              ...(metadata || {}),
            }),
        },
        debounceMs: TEXT_DEBOUNCE_MS,
        throttleCharDelta: TEXT_THROTTLE_CHAR_DELTA,
      });
    }
    return collectorRef.current;
  }, [instance.fieldId, traceLogger]);

  const flushForSubmit = useCallback(() => {
    collectorRef.current?.flush('submit');
  }, []);

  useEffect(() => registerFlush(flushForSubmit), [flushForSubmit, registerFlush]);

  // 恢复场景（F8）：未编辑的恢复值必须进入提交状态（getValuesSnapshot），
  // 与 UI 显示一致；恢复初始化不是学生操作，不产生任何 trace 事件。
  useEffect(() => {
    const restored = instance.initialText;
    if (
      typeof restored === 'string' &&
      restored.length > 0 &&
      getInstanceValue(instance.instanceId) === undefined
    ) {
      updateInstanceValue(instance.instanceId, restored);
    }
    // 仅挂载时执行一次恢复种子化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(
    () => () => {
      collectorRef.current?.dispose();
      collectorRef.current = null;
    },
    [traceLogger]
  );

  const handleFocus = () => {
    getCollector()?.onFocus(text);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const nextValue = event.target.value;
    getCollector()?.onChange(nextValue, {
      isComposing: Boolean((event.nativeEvent as InputEvent).isComposing),
      metadata: { source_instance_id: instance.instanceId },
    });
    setText(nextValue);
    updateInstanceValue(instance.instanceId, nextValue);
  };

  const handleBlur = () => {
    getCollector()?.onBlur(text, { source_instance_id: instance.instanceId });
  };

  const sharedControlProps = {
    id: instance.instanceId,
    ...(labelContent !== undefined
      ? { 'aria-label': instance.questionText || instance.fieldId }
      : {}),
    className: classNames.control ?? styles.textInput,
    value: text,
    placeholder: instance.placeholder || '',
    onFocus: handleFocus,
    onChange: handleChange,
    onBlur: handleBlur,
    ...(maxLength !== undefined ? { maxLength } : {}),
    ...(showCharacterCount && maxLength !== undefined
      ? { 'aria-describedby': `${instance.instanceId}_count` }
      : {}),
  };

  return (
    <div
      className={classNames.root ?? styles.declarativeBlock}
      data-declarative-instance={instance.instanceId}
      data-has-value={text.trim().length > 0}
    >
      <label className={classNames.label ?? styles.fieldLabel} htmlFor={instance.instanceId}>
        {labelContent ?? (instance.questionText || instance.fieldId)}
        {instance.required && (
          <span className={classNames.requiredMark ?? styles.requiredMark}>*</span>
        )}
      </label>
      {multiline ? (
        <textarea
          {...sharedControlProps}
          rows={rows}
          className={classNames.control ?? `${styles.textInput} ${styles.textArea}`}
        />
      ) : (
        <input {...sharedControlProps} type="text" />
      )}
      {showCharacterCount && maxLength !== undefined && (
        <span id={`${instance.instanceId}_count`} className={classNames.counter ?? styles.characterCount}>
          {text.length}/{maxLength}
        </span>
      )}
    </div>
  );
}
