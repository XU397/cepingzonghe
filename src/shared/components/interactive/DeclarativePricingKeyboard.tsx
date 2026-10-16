import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createTextEventCollector } from '@shared/services/submission/trace/collectors/text';
import {
  TEXT_DEBOUNCE_MS,
  TEXT_THROTTLE_CHAR_DELTA,
} from '@shared/services/submission/trace/contracts';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import {
  DEFAULT_PRICING_KEYBOARD_LAYOUT,
  pricingCalcFieldId,
  pricingTotalFieldId,
  type InstanceDeclaration,
} from '@shared/assembly/types';
import styles from './declarative.module.css';
import type { MechanismClassNames } from './presentation';

/**
 * 声明式计价键盘（hci.pricing.keyboard，HCI-CP-04）。
 *
 * 机制语义沿用 g4 火车购票 Page11/VirtualKeyboard 原键盘与规则：
 * - 键盘布局默认为原布局（数字 0-9、运算符 + - × ÷、小数点 .、等号 =、
 *   回车 ↵），任务可通过 pricing.layout 覆盖；
 * - 按键把字符**追加**到计算过程；回车键换行（'\n'）；
 * - **原键盘没有退格/清除键，也不做重复按键去重或数值修正**——修正路径
 *   是另起一行（回车换行）重新列出算式，总价可在输入框内直接编辑；
 * - 总价在独立数值输入框填写（保留输入法 composition 语义）；总价对错
 *   （如正整数约束）是任务提交规则，组件不计算、不判断。
 *
 * 采集（hci-common-l2-contract v1.1.0，零新事件族）：计算过程与总价均复用
 * createTextEventCollector 文本合并粒度（不逐键上报原始点击；回车换行并入
 * 文本变更；blur/submit/dispose 补齐收尾）。首次按键视为键盘会话开始
 * （TEXT_FOCUS）；总价输入有真实 focus/blur 语义。field_id 使用派生字段：
 * <fieldId>__calc_process 与 <fieldId>__total_price。
 *
 * 单一状态源（AC03）：计算过程与总价以 ref 为源（批处理安全），state 仅
 * 渲染镜像；每次变更把 { calculationProcess, totalPrice } 发布到
 * AssemblyPageProvider——最终结构化答案与画面来自同一快照。
 *
 * disabled（提交锁定，CP-03 F3 模式）：禁用期间键盘与总价输入只读、
 * 零学生事件。
 *
 * initialCalculation/initialTotal（呈现层恢复 props，HCI-CP-10）：可选，
 * 默认 undefined 行为与引入前完全一致（首渲染空文本）。提供时首渲染
 * 种子化已输入的计算过程/总票价（恢复不是学生操作、零事件；挂载种子化
 * 快照含恢复值）——与 RouteMap initialMileages（CP-08）/TimelinePlanBoard
 * initialPlacements（CP-09）同族边界论证：恢复是呈现层关注点，不进组件
 * 声明、不影响采集语义（恢复后续写经 collector onFocus 以恢复文本为
 * 基线，只记录新增量——F2 会话语义保持）。
 */

const CALC_PLACEHOLDER = '请在此处输入你的回答。';

export interface PricingKeyboardSnapshot {
  calculationProcess: string;
  totalPrice: string;
}

export default function DeclarativePricingKeyboard({
  instance,
  disabled = false,
  initialCalculation,
  initialTotal,
  classNames,
}: {
  instance: InstanceDeclaration;
  disabled?: boolean;
  classNames?: MechanismClassNames;
  initialCalculation?: string;
  initialTotal?: string;
}) {
  const { pageDeclaration } = useAssemblyPage();
  const scopeKey = `${pageDeclaration.pageId}::${instance.instanceId}::hci.pricing.keyboard@1.0.0`;
  return (
    <PricingKeyboardScope
      key={scopeKey}
      instance={instance}
      disabled={disabled}
      initialCalculation={initialCalculation}
      initialTotal={initialTotal}
      classNames={classNames}
    />
  );
}

function PricingKeyboardScope({
  instance,
  disabled,
  initialCalculation,
  initialTotal,
  classNames = {},
}: {
  instance: InstanceDeclaration;
  disabled: boolean;
  classNames?: MechanismClassNames;
  initialCalculation?: string;
  initialTotal?: string;
}) {
  const { traceLogger, updateInstanceValue, registerFlush } = useAssemblyPage();
  const instanceId = instance.instanceId;
  const pricing = instance.pricing;

  const layout = useMemo(
    () => (pricing?.layout ?? DEFAULT_PRICING_KEYBOARD_LAYOUT).map((row) => [...row]),
    [pricing?.layout]
  );
  const totalLabel = pricing?.totalLabel ?? '总票价';
  const unitLabel = pricing?.unitLabel ?? '元';
  // HCI-CP-10 修复轮 F2：按键 aria 与计算过程占位文本可由任务声明显式覆盖
  //（未声明时保留共享默认值，供其他模块；g4 实例传入声明值——文案随任务身份）
  const keyAriaLabel = useMemo(
    () => (key: string) => (pricing?.keyAriaLabel ?? '按键 {key}').replaceAll('{key}', key),
    [pricing?.keyAriaLabel]
  );
  const calcPlaceholder = pricing?.calcPlaceholder ?? CALC_PLACEHOLDER;

  // 恢复值首渲染种子化（默认 undefined → ''，行为与引入前一致；ref 为源、
  // state 仅镜像——CP-02 F1 纪律）
  const restoredCalc = initialCalculation ?? '';
  const restoredTotal = initialTotal ?? '';
  const calcRef = useRef(restoredCalc);
  const totalRef = useRef(restoredTotal);
  const [calculationProcess, setCalculationProcess] = useState(restoredCalc);
  const [totalPrice, setTotalPrice] = useState(restoredTotal);

  const calcCollectorRef = useRef<ReturnType<typeof createTextEventCollector> | null>(null);
  const totalCollectorRef = useRef<ReturnType<typeof createTextEventCollector> | null>(null);

  const buildCollector = useCallback(
    (fieldId: string, baseMetadata: Record<string, unknown>) =>
      createTextEventCollector({
        fieldId,
        logger: {
          textFocus: (id, valueBefore) =>
            traceLogger.textFocus(id, valueBefore, {
              actor: 'student',
              ...baseMetadata,
            }),
          textChange: (id, valueBefore, valueAfter, metadata) =>
            traceLogger.textChange(id, valueBefore, valueAfter, {
              actor: 'student',
              ...baseMetadata,
              ...(metadata || {}),
            }),
          textBlur: (id, valueBefore, valueAfter, metadata) =>
            traceLogger.textBlur(id, valueBefore, valueAfter, {
              actor: 'student',
              ...baseMetadata,
              ...(metadata || {}),
            }),
        },
        debounceMs: TEXT_DEBOUNCE_MS,
        throttleCharDelta: TEXT_THROTTLE_CHAR_DELTA,
      }),
    [traceLogger]
  );

  const getCalcCollector = useCallback(() => {
    if (!traceLogger) {
      return null;
    }
    if (!calcCollectorRef.current) {
      calcCollectorRef.current = buildCollector(pricingCalcFieldId(instance.fieldId), {
        source_instance_id: instanceId,
      });
    }
    return calcCollectorRef.current;
  }, [buildCollector, instance.fieldId, instanceId, traceLogger]);

  const getTotalCollector = useCallback(() => {
    if (!traceLogger) {
      return null;
    }
    if (!totalCollectorRef.current) {
      totalCollectorRef.current = buildCollector(pricingTotalFieldId(instance.fieldId), {
        source_instance_id: instanceId,
      });
    }
    return totalCollectorRef.current;
  }, [buildCollector, instance.fieldId, instanceId, traceLogger]);

  const publishSnapshot = useCallback(
    (calc: string, total: string) => {
      const snapshot: PricingKeyboardSnapshot = {
        calculationProcess: calc,
        totalPrice: total,
      };
      updateInstanceValue(instanceId, snapshot);
    },
    [instanceId, updateInstanceValue]
  );

  /** 挂载即种子化初始快照（系统呈现不产生学生事件；keyed 重挂后自动重置） */
  useEffect(() => {
    publishSnapshot(calcRef.current, totalRef.current);
    // 仅挂载一次（keyed 重挂即新作用域）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * 键盘会话是否已开始（首次按键等价 focus，后续按键沿用同一会话）。
   * F2 修复轮：提交收尾（flush）后必须重置——flush 已把 collector 的聚焦
   * 会话闭合（TEXT_CHANGE/TEXT_BLUR 收尾），此后学生继续按键/输入时以
   * **当前文本开启新会话**（onFocus 以当前值为基线，只记录新增量），
   * 否则续写永远不会再有 TEXT_BLUR，最终全文证据丢失。
   */
  const calcSessionStartedRef = useRef(false);
  const totalSessionStartedRef = useRef(false);

  /**
   * 提交收尾/卸载：未闭合的键盘会话与总价输入补齐收尾。
   * F2：flush 后同步重置两个会话标志——续写以当前文本开启新会话，
   * 最终提交的 TEXT_BLUR 携带全文（最终值证据完整）；重复 flush 幂等
   * （collector 内部 lastLoggedValue 相同则跳过，会话已闭合则不再发 blur）。
   */
  useEffect(() => {
    const flushPricing = () => {
      calcCollectorRef.current?.flush('submit');
      totalCollectorRef.current?.flush('submit');
      calcSessionStartedRef.current = false;
      totalSessionStartedRef.current = false;
    };
    const unregister = registerFlush(flushPricing);
    return () => {
      unregister();
      calcCollectorRef.current?.dispose();
      totalCollectorRef.current?.dispose();
      calcCollectorRef.current = null;
      totalCollectorRef.current = null;
    };
  }, [registerFlush]);

  /** 计算过程文本变更进入采集器（合并粒度；只能由键盘驱动） */
  const handleCalcCollected = useCallback(
    (next: string) => {
      const collector = getCalcCollector();
      if (!collector) {
        return;
      }
      if (!calcSessionStartedRef.current) {
        calcSessionStartedRef.current = true;
        collector.onFocus(calcRef.current);
      }
      collector.onChange(next, {
        isComposing: false,
        metadata: { source_instance_id: instanceId },
      });
    },
    [getCalcCollector, instanceId]
  );

  /** 键盘按键：原键盘规则——按键追加字符；回车键换行 */
  const handleKeyPress = useCallback(
    (key: string) => {
      if (disabled) {
        return;
      }
      const appended = key === '↵' ? `${calcRef.current}\n` : `${calcRef.current}${key}`;
      handleCalcCollected(appended);
      calcRef.current = appended;
      setCalculationProcess(appended);
      publishSnapshot(appended, totalRef.current);
    },
    [disabled, handleCalcCollected, publishSnapshot]
  );

  const handleTotalFocus = useCallback(() => {
    if (disabled) {
      return;
    }
    // F2：会话标志门控——活动会话中的重复 focus 不重置采集基线（防吞增量）；
    // flush 闭合后的重新聚焦开启新会话
    if (!totalSessionStartedRef.current) {
      totalSessionStartedRef.current = true;
      getTotalCollector()?.onFocus(totalRef.current);
    }
  }, [disabled, getTotalCollector]);

  const handleTotalChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      if (disabled) {
        return;
      }
      const nextValue = event.target.value;
      const collector = getTotalCollector();
      if (collector) {
        // F2：flush 闭合后未重新聚焦就继续输入（无 focus 事件的输入路径）——
        // 以当前文本开启新会话，保证最终 TEXT_BLUR 全文收尾
        if (!totalSessionStartedRef.current) {
          totalSessionStartedRef.current = true;
          collector.onFocus(totalRef.current);
        }
        collector.onChange(nextValue, {
          isComposing: Boolean((event.nativeEvent as InputEvent).isComposing),
          metadata: { source_instance_id: instanceId },
        });
      }
      totalRef.current = nextValue;
      setTotalPrice(nextValue);
      publishSnapshot(calcRef.current, nextValue);
    },
    [disabled, getTotalCollector, instanceId, publishSnapshot]
  );

  const handleTotalBlur = useCallback(() => {
    if (disabled) {
      return;
    }
    // F2：仅活动会话的 blur 闭合会话（无会话的孤立 blur 不产生事件）
    if (totalSessionStartedRef.current) {
      totalSessionStartedRef.current = false;
      getTotalCollector()?.onBlur(totalRef.current, {
        source_instance_id: instanceId,
      });
    }
  }, [disabled, getTotalCollector, instanceId]);

  const calcLines = useMemo(
    () => (calculationProcess === '' ? [''] : calculationProcess.split('\n')),
    [calculationProcess]
  );

  return (
    <section
      className={classNames.declarativeBlock ?? styles.declarativeBlock}
      data-declarative-instance={instanceId}
      aria-label={instance.questionText || '计价键盘'}
    >
      <legend className={classNames.fieldLabel ?? styles.fieldLabel}>
        {instance.questionText || '计价键盘'}
        {instance.required && (
          <span className={classNames.requiredMark ?? styles.requiredMark}>*</span>
        )}
      </legend>

      <div className={classNames.pricingLayout ?? styles.pricingLayout}>
        <div className={classNames.pricingCalcArea ?? styles.pricingCalcArea}>
          <div
            className={classNames.calcDisplay ?? styles.calcDisplay}
            data-calc-display={instanceId}
          >
            {calcLines.map((line, index) => (
              <div
                key={`${instanceId}-line-${index}`}
                className={classNames.calcLine ?? styles.calcLine}
                data-testid="pricing-calc-line"
              >
                {line || (
                  <span className={classNames.calcPlaceholder ?? styles.calcPlaceholder}>
                    {calcPlaceholder}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className={classNames.totalPriceRow ?? styles.totalPriceRow}>
            <label
              className={classNames.totalPriceLabel ?? styles.totalPriceLabel}
              htmlFor={`${instanceId}_total_price`}
            >
              {totalLabel}（{unitLabel}）
            </label>
            <input
              id={`${instanceId}_total_price`}
              type="text"
              className={classNames.totalPriceInput ?? styles.totalPriceInput}
              value={totalPrice}
              aria-label={`${totalLabel}（${unitLabel}）`}
              data-total-price-input={instanceId}
              onFocus={handleTotalFocus}
              onChange={handleTotalChange}
              onBlur={handleTotalBlur}
              disabled={disabled}
            />
          </div>
        </div>

        <div
          className={classNames.pricingKeyboard ?? styles.pricingKeyboard}
          data-pricing-keyboard={instanceId}
        >
          {layout.map((row, rowIndex) => (
            <div
              key={`${instanceId}-krow-${rowIndex}`}
              className={classNames.pricingKeyRow ?? styles.pricingKeyRow}
            >
              {row.map((key) => (
                <button
                  key={`${instanceId}-key-${key}`}
                  type="button"
                  className={[
                    classNames.pricingKey ?? styles.pricingKey,
                    key === '↵' ? (classNames.pricingKeyEnter ?? styles.pricingKeyEnter) : '',
                    ['+', '-', '×', '÷'].includes(key)
                      ? (classNames.pricingKeyOperator ?? styles.pricingKeyOperator)
                      : '',
                  ].join(' ')}
                  onClick={() => handleKeyPress(key)}
                  aria-label={keyAriaLabel(key)}
                  data-pricing-key={key}
                  disabled={disabled}
                >
                  {key}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
