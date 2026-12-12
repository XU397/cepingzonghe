import React, { useRef, useState } from 'react';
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
import s from '../styles/Inquiry.module.css';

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
  label: `${t} 小时`,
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

const pageId = 'page_12_solution_selection';
const Page13SolutionSelection: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_18_Solution_Selection' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  const title = useBunDeclarationInstance(pageId, 'inst_solution_instruction')?.content?.title;
  const table = useBunDeclarationInstance(pageId, 'inst_plan_table_instruction')?.content;
  const reason = useBunDeclarationInstance(pageId, 'inst_reason_text');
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
    requestAnimationFrame(() => document.getElementById(newRow.id)?.focus());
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
    const nextRows = rowsRef.current.map(r => ({
      ...r,
      isBest: r.id === rowId ? !r.isBest : false,
    }));
    commitRows(nextRows);
    traceLogger?.selectBest(rowId, previousBest);
    syncTableAnswers(nextRows);
  };

  return (
    <BunAssemblyProvider
      standardPageId={pageId}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <main className={[s.page, s.solution].join(' ')}>
        <h1>{title}</h1>
        <p className={s.goal}>
          <DeclarationInstructionText
            standardPageId={pageId}
            fieldId="solution_instruction_bun"
            highlightTerms={['70 mL', '1.5 倍']}
            highlightClassName={s.emphasis}
          />
        </p>
        <div className={[s.split, s.final].join(' ')}>
          <BunLineChart
            onFocusPoint={(pointId, data) =>
              traceLogger?.chartHover('solution_chart_bun', pointId, {
                hover_ms: 0,
                data_snapshot: data,
              })
            }
          />
          <div className={[s.paper, s.plan].join(' ')}>
            <div className={s.line}>
              <h2>{table?.title}</h2>
              <button type="button" className={s.add} onClick={addRow} data-testid="plan-add-row">
                ＋ 添加方案
              </button>
            </div>
            <div className={s.rows} role="region" aria-label="方案列表" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th>推荐</th>
                    <th>温度</th>
                    <th>时间</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={row.id}
                      className={row.isBest ? s.best : undefined}
                      data-testid={`plan-row-${index + 1}`}
                    >
                      <td>
                        <button
                          type="button"
                          aria-pressed={row.isBest}
                          onClick={() => toggleBest(row.id)}
                          aria-label={`${row.isBest ? '取消' : '标记'}方案 ${index + 1} 为最佳`}
                          data-testid={`plan-best-${index + 1}`}
                        >
                          <svg
                            width="26"
                            height="28"
                            viewBox="0 0 26 30"
                            stroke="currentColor"
                            fill={row.isBest ? '#ffcf4a' : 'none'}
                            strokeWidth="2"
                            strokeLinecap="round"
                          >
                            <path d="M9 21c0-6-5-5-5-11a9 9 0 0 1 18 0c0 6-5 5-5 11ZM10 25h6m-5 3h4M13 20v-7l-3-3m3 3l3-3" />
                          </svg>
                        </button>
                      </td>

                      <td>
                        <select
                          id={row.id}
                          value={row.temperature}
                          onChange={e => updateRow(row.id, 'temperature', e.target.value)}
                          aria-label={`方案 ${index + 1} 温度`}
                        >
                          {TEMPERATURE_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          value={row.time}
                          onChange={e => updateRow(row.id, 'time', e.target.value)}
                          aria-label={`方案 ${index + 1} 时间`}
                        >
                          {TIME_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => deleteRow(row.id)}
                          aria-label={`删除方案 ${index + 1}`}
                          data-testid={`plan-delete-${index + 1}`}
                        >
                          删除
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!rows.length && <p className={s.empty}>{table?.body}</p>}
            </div>
            <div className={s.field}>
              <strong>
                <label htmlFor="inst_reason_text" data-testid="reason-label-from-declaration">
                  {reason?.questionText}
                </label>
              </strong>
              <DeclarativeSlot standardPageId={pageId} instanceId="inst_reason_text" />
            </div>
          </div>
        </div>
      </main>
    </BunAssemblyProvider>
  );
};

export default Page13SolutionSelection;
