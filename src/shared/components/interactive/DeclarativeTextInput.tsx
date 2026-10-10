import { useCallback, useEffect, useRef, useState } from 'react';
import { createTextEventCollector } from '@shared/services/submission/trace/collectors/text';
import {
  TEXT_DEBOUNCE_MS,
  TEXT_THROTTLE_CHAR_DELTA,
} from '@shared/services/submission/trace/contracts';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';

/**
 * 声明式文本输入（hci.text.input）。
 *
 * 复用既有 createTextEventCollector 语义：
 * - 输入法 composition 期间不落 TEXT_CHANGE；
 * - 按 debounce/字符增量合并，不逐字上报；
 * - blur / 提交 flush / 卸载 dispose 均补齐收尾。
 */
export default function DeclarativeTextInput({
  instance,
}: {
  instance: InstanceDeclaration;
}) {
  const { traceLogger, getInstanceValue, updateInstanceValue, registerFlush } =
    useAssemblyPage();

  const initialValue = String(
    getInstanceValue(instance.instanceId) ?? instance.initialText ?? ''
  );
  const [text, setText] = useState(initialValue);

  const collectorRef = useRef<ReturnType<typeof createTextEventCollector> | null>(
    null
  );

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

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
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

  return (
    <div
      className={styles.declarativeBlock}
      data-declarative-instance={instance.instanceId}
    >
      <label className={styles.fieldLabel} htmlFor={instance.instanceId}>
        {instance.questionText || instance.fieldId}
        {instance.required && <span className={styles.requiredMark}>*</span>}
      </label>
      <input
        id={instance.instanceId}
        type="text"
        className={styles.textInput}
        value={text}
        placeholder={instance.placeholder || ''}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
      />
    </div>
  );
}
