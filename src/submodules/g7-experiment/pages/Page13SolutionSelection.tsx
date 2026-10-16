import React, { useMemo, useRef, useState } from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  BunAssemblyProvider,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
import BunLineChart from '../components/BunLineChart';
import { TEMPERATURES } from '../models';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';

/**
 * HCI-CP-07 迁移：方案选择（page_12_solution_selection，E1）。
 *
 * **末页兼任务出口**（AC04 红线）：本页必答=至少一行方案 + 💡最佳
 * 标记 + 理由非空（三条 missing 检查），提交成功即任务完成——
 * Component 的 goToNextPage 在末页调用 flowContext.onComplete()
 * （Flow 999），没有独立完成页，不得误当纯完成页。
 *
 * 动态方案表格（温度 5 档/时间 1-8h 半小时步进 15 档/💡互斥/删除/
 * 新增）为蒸馒头专有部件，采集 ADD_ROW/DELETE_ROW/SET_PLAN_PARAM/
 * SELECT_BEST；折线图（SVG 自研，数据同 simulationTableData）悬停记
 * CHART_HOVER。方案说明与表格操作说明唯一源自声明。答案：
 * '方案组合'=solutionRows JSON、'方案理由'=trim、'最佳方案'=
 * bestSolutions JSON（有 💡 才写）——与旧 Page_18 提交形态一致。
 */
const TEMPERATURE_OPTIONS = TEMPERATURES.map(t => ({ label: `${t}°C`, value: String(t) }));
const TIME_OPTIONS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8].map(t => ({
  label: `${t}h`,
  value: String(t),
}));

interface PlanRow {
  id: string;
  temperature: string;
  time: string;
  isBest: boolean;
}

let planRowSeq = 0;
const makeRow = (): PlanRow => {
  planRowSeq += 1;
  return {
    id: `page_12_solution_row_${Date.now()}_${planRowSeq}`,
    temperature: TEMPERATURE_OPTIONS[0].value,
    time: TIME_OPTIONS[0].value,
    isBest: false,
  };
};

/** 理由输入 label 唯一源自声明实例 questionText（C7R2） */
const ReasonLabelFromDeclaration: React.FC = () => {
  const instance = useBunDeclarationInstance('page_12_solution_selection', 'inst_reason_text');
  return <>{instance?.questionText}</>;
};

const Page13SolutionSelection: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_18_Solution_Selection' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  const [rows, setRows] = useState<PlanRow[]>([]);
  // rows 的 ref 镜像：同批连点（连加两行）时 handler 读闭包 state 会
  // 丢行——一切 handler 计算读 ref，state 仅作渲染镜像（CP-02 F1 纪律）
  const rowsRef = useRef<PlanRow[]>([]);
  const commitRows = (nextRows: PlanRow[]) => {
    rowsRef.current = nextRows;
    setRows(nextRows);
  };

  const syncTableAnswers = (currentRows: PlanRow[]) => {
    const solutionRows = currentRows.map((row, index) => ({
      index: index + 1,
      temperature: `${row.temperature}°C`,
      time: `${row.time}小时`,
      isBest: Boolean(row.isBest),
    }));
    const bestSolutions = solutionRows.filter(row => row.isBest);
    collectAnswer({ targetElement: '方案组合', value: JSON.stringify(solutionRows) });
    if (bestSolutions.length > 0) {
      collectAnswer({ targetElement: '最佳方案', value: JSON.stringify(bestSolutions) });
    } else {
      collectAnswer({ targetElement: '最佳方案', value: undefined });
    }
  };

  const addRow = () => {
    const newRow = makeRow();
    const nextRows = [...rowsRef.current, newRow];
    commitRows(nextRows);
    traceLogger?.addRow(newRow.id, {});
    syncTableAnswers(nextRows);
  };

  const deleteRow = (rowId: string) => {
    const nextRows = rowsRef.current.filter(row => row.id !== rowId);
    commitRows(nextRows);
    traceLogger?.deleteRow(rowId, {});
    syncTableAnswers(nextRows);
  };

  const updateRow = (rowId: string, field: 'temperature' | 'time', value: string) => {
    const row = rowsRef.current.find(r => r.id === rowId);
    if (!row) return;
    const valueBefore = row[field];
    const nextRows = rowsRef.current.map(r => (r.id === rowId ? { ...r, [field]: value } : r));
    commitRows(nextRows);
    traceLogger?.setPlanParam(
      rowId,
      field === 'temperature' ? 'plan_param_temperature' : 'plan_param_time',
      valueBefore,
      value,
      {}
    );
    syncTableAnswers(nextRows);
  };

  const toggleBest = (rowId: string) => {
    const previousBest = rowsRef.current.find(r => r.isBest)?.id || null;
    const nextRows = rowsRef.current.map(r => ({ ...r, isBest: r.id === rowId ? !r.isBest : false }));
    commitRows(nextRows);
    traceLogger?.selectBest(rowId, previousBest);
    syncTableAnswers(nextRows);
  };

  const reasonLength = useMemo(
    () => ((answers['方案理由'] as string) || '').trim().length,
    [answers]
  );

  return (
    <BunAssemblyProvider
      standardPageId="page_12_solution_selection"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={`${styles.pageContainer} ${layout.solutionPage}`}>
        <h1 className={`${styles.pageTitle} ${layout.solutionTitle}`}>蒸馒头: 方案选择</h1>

        <p className={`${styles.instructionCard} ${layout.solutionInstruction}`}>
          <DeclarationInstructionText
            standardPageId="page_12_solution_selection"
            fieldId="solution_instruction_bun"
            highlightTerms={['1.5倍', '70ml', '所有可能的温度和时间组合', '点亮 💡', '简要说明']}
            highlightClassName={styles.highlight}
          />
        </p>

        <div className={layout.solutionColumns}>
          <div className={layout.chartPanel}>
            <BunLineChart
              onFocusPoint={(pointId, data) =>
                traceLogger?.chartHover('solution_chart_bun', pointId, {
                  hover_ms: 0,
                  data_snapshot: data,
                })
              }
            />
          </div>

          <div className={layout.solutionFields}>
            <div className={layout.planTableCard}>
              <div className={layout.planHeader}>
                <h3 className={layout.planTitle}>方案选择表</h3>
                <button
                  type="button"
                  className={styles.addRowButton}
                  onClick={addRow}
                  data-testid="plan-add-row"
                >
                  + 新增方案
                </button>
              </div>
              <p className={layout.tableInstruction}>
                <DeclarationInstructionText
                  standardPageId="page_12_solution_selection"
                  fieldId="plan_table_instruction_bun"
                />
              </p>
              <div className={layout.tableScroll} role="region" aria-label="方案列表" tabIndex={0}>
              <table className={styles.planTable}>
                <thead>
                  <tr>
                    <th>选择最佳</th>
                    <th>序号</th>
                    <th>温度</th>
                    <th>时间</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.id} data-testid={`plan-row-${index + 1}`}>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={`${styles.bestButton} ${row.isBest ? styles.bestButtonActive : ''}`}
                          onClick={() => toggleBest(row.id)}
                          aria-label={`${row.isBest ? '取消' : '标记'}方案 ${index + 1} 为最佳`}
                          data-testid={`plan-best-${index + 1}`}
                        >
                          {row.isBest ? '💡' : '○'}
                        </button>
                      </td>
                      <td style={{ textAlign: 'center' }}>{index + 1}</td>
                      <td>
                        <select
                          className={styles.planSelect}
                          value={row.temperature}
                          onChange={e => updateRow(row.id, 'temperature', e.target.value)}
                          aria-label={`方案 ${index + 1} 温度`}
                        >
                          {TEMPERATURE_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          className={styles.planSelect}
                          value={row.time}
                          onChange={e => updateRow(row.id, 'time', e.target.value)}
                          aria-label={`方案 ${index + 1} 时间`}
                        >
                          {TIME_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={styles.deleteRowButton}
                          onClick={() => deleteRow(row.id)}
                          aria-label={`删除方案 ${index + 1}`}
                          data-testid={`plan-delete-${index + 1}`}
                        >
                          删除
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: '#637287', padding: 10 }}>
                        暂无方案，请点击新增按钮添加。
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>
            </div>

            <div className={layout.reasonCard}>
              <label className={`${styles.reasonLabel} ${layout.reasonLabel}`} htmlFor="inst_reason_text" data-testid="reason-label-from-declaration">
                <ReasonLabelFromDeclaration />
              </label>
              <DeclarativeSlot
                standardPageId="page_12_solution_selection"
                instanceId="inst_reason_text"
              />
              <p className={`${styles.charCount} ${layout.reasonCount}`}>{reasonLength > 0 ? `${reasonLength} 字` : ''}</p>
            </div>
          </div>
        </div>
      </div>
    </BunAssemblyProvider>
  );
};

export default Page13SolutionSelection;
