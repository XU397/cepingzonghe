import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page13HoneySolution.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  HoneyAssemblyProvider,
} from '../declarative/HoneyAssemblyPage';
import LineChart from '../components/LineChart';

/**
 * HCI-CP-06 迁移（page_12 E1；C6R1 修复：表格操作说明入声明同源）：
 * 折线图（CHART_HOVER）与动态方案表格
 * （ADD_ROW/DELETE_ROW/SET_PLAN_PARAM/SELECT_BEST）为蜂蜜专有部件，
 * 保留原实现与采集语义；任务说明正文唯一源自声明
 * （solution_selection_instruction_12_01，⭐ 高亮）；理由（Q8_理由）
 * 由声明组装渲染共享文本组件（多行 2 行 500 字上限=蜂蜜原规则），
 * 理由操作说明（至少4个字）同源声明 reason_instruction。
 */
const TEMPERATURE_CHOICES = [25, 30, 35, 40, 45];
const WATER_CONTENT_CHOICES = [15, 17, 19, 21];

interface PlanRow {
  rowId: string;
  temperature: string;
  waterContent: string;
  isBest: boolean;
}

const makeRow = (): PlanRow => ({
  rowId: `page_12_solution_selection_row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  temperature: '',
  waterContent: '',
  isBest: false,
});

const Page13HoneySolution: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_solution' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  // Pre-seed one row to match legacy Page14_Solution initial state.
  const [rows, setRows] = useState<PlanRow[]>(() => {
    const initial = [makeRow()];
    return initial;
  });
  const reasonText = (answers.Q8_理由 as string) || '';

  const syncTable = (currentRows: PlanRow[]) => {
    const hasValidRow = currentRows.some(
      r => r.temperature !== '' && r.waterContent !== ''
    );
    collectAnswer({
      targetElement: 'Q8_方案表格',
      value: hasValidRow ? JSON.stringify(currentRows) : '',
    });
  };

  const addRow = () => {
    const newRow = makeRow();
    const nextRows = [...rows, newRow];
    setRows(nextRows);
    traceLogger?.addRow(newRow.rowId, {});
    syncTable(nextRows);
  };

  const deleteRow = (rowId: string) => {
    if (rows.length === 1) {
      return; // keep at least one row (legacy behavior)
    }
    const nextRows = rows.filter(row => row.rowId !== rowId);
    setRows(nextRows);
    traceLogger?.deleteRow(rowId, {});
    syncTable(nextRows);
  };

  const updateRow = (rowId: string, field: 'temperature' | 'waterContent', value: string) => {
    const row = rows.find(r => r.rowId === rowId);
    if (!row) return;
    const valueBefore = row[field];
    const nextRows = rows.map(r => (r.rowId === rowId ? { ...r, [field]: value } : r));
    setRows(nextRows);
    traceLogger?.setPlanParam(
      rowId,
      field === 'temperature' ? 'plan_param_1' : 'plan_param_2',
      valueBefore,
      value,
      {}
    );
    syncTable(nextRows);
  };

  const toggleBest = (rowId: string) => {
    const previousBest = rows.find(r => r.isBest)?.rowId || null;
    const nextRows = rows.map(r => ({ ...r, isBest: r.rowId === rowId }));
    setRows(nextRows);
    traceLogger?.selectBest(rowId, previousBest);
    collectAnswer({ targetElement: 'Q8_最优方案', value: rowId });
    syncTable(nextRows);
  };

  return (
    <HoneyAssemblyProvider
      standardPageId="page_12_solution_selection"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <header className={styles.header}>
          <div className={styles.badge}>12</div>
          <div className={styles.headerContent}>
            <h1 className={styles.title}>蜂蜜变稀：选择最佳方案</h1>
            <p className={styles.subtitle}>
              <DeclarationInstructionText
                standardPageId="page_12_solution_selection"
                fieldId="solution_selection_instruction_12_01"
                highlightTerms={[{ term: '⭐' }]}
              />
            </p>
          </div>
        </header>

        <div className={styles.contentLayout}>
          {/* 左侧：折线图 */}
          <div className={styles.leftPanel}>
            <LineChart
              temperatureRange={TEMPERATURE_CHOICES}
              waterContentOptions={WATER_CONTENT_CHOICES}
              height="100%"
              showLegend
              showGrid
              onChartFocus={() =>
                traceLogger?.chartHover('chart_evidence_1', 'chart_focus', {
                  hover_ms: 0,
                  data_snapshot: {},
                })
              }
              onDataPointFocus={data =>
                traceLogger?.chartHover('chart_evidence_1', `temp_${data.temperature}_water_${data.waterContent}`, {
                  hover_ms: 0,
                  data_snapshot: data,
                })
              }
            />
          </div>

          {/* 右侧：动态表格 + 理由输入 */}
          <div className={styles.rightPanel}>
            <div className={styles.tableCard}>
              <h3 className={styles.tableTitle}>方案选择</h3>
              <p className={styles.tableHint}>
                <DeclarationInstructionText
                  standardPageId="page_12_solution_selection"
                  fieldId="plan_table_instruction"
                />
              </p>

              <div className={styles.tableContainer}>
                <table className={styles.dynamicTable}>
                  <thead>
                    <tr>
                      <th className={styles.iconColumn}>序号</th>
                      <th className={styles.selectColumn}>温度</th>
                      <th className={styles.selectColumn}>含水量</th>
                      <th className={styles.bestColumn}>最佳方案</th>
                      <th className={styles.actionColumn}>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={row.rowId} className={styles.tableRow}>
                        <td className={styles.iconCell}>
                          <div className={styles.sequenceNumber}>{index + 1}</div>
                        </td>
                        <td className={styles.selectCell}>
                          <select
                            value={row.temperature}
                            onChange={e => updateRow(row.rowId, 'temperature', e.target.value)}
                            className={styles.selectInput}
                            aria-label={`组合${index + 1}温度选择`}
                          >
                            <option value="">下拉菜单</option>
                            {TEMPERATURE_CHOICES.map(temp => (
                              <option key={temp} value={temp}>
                                {temp}°C
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className={styles.selectCell}>
                          <select
                            value={row.waterContent}
                            onChange={e => updateRow(row.rowId, 'waterContent', e.target.value)}
                            className={styles.selectInput}
                            aria-label={`组合${index + 1}含水量选择`}
                          >
                            <option value="">下拉菜单</option>
                            {WATER_CONTENT_CHOICES.map(wc => (
                              <option key={wc} value={wc}>
                                {wc}%
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className={styles.bestCell}>
                          <button
                            type="button"
                            onClick={() => toggleBest(row.rowId)}
                            className={`${styles.starButton} ${row.isBest ? styles.starActive : ''}`}
                            aria-label={`${row.isBest ? '取消标记' : '标记'}组合${index + 1}为最佳方案`}
                            title={row.isBest ? '点击取消标记为最佳方案' : '点击标记为最佳方案'}
                          >
                            {row.isBest ? '⭐' : '☆'}
                          </button>
                        </td>
                        <td className={styles.actionCell}>
                          <button
                            type="button"
                            onClick={() => deleteRow(row.rowId)}
                            className={styles.deleteButton}
                            disabled={rows.length === 1}
                            aria-label={`删除组合${index + 1}`}
                          >
                            ❌删除
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className={styles.tableActions}>
                <button type="button" onClick={addRow} className={styles.addButton}>
                  + 新增
                </button>
              </div>
            </div>

            <div className={styles.reasonCard}>
              <h4 className={styles.reasonTitle}>说明理由</h4>
              <p className={styles.reasonHint}>
                <DeclarationInstructionText
                  standardPageId="page_12_solution_selection"
                  fieldId="reason_instruction"
                />
              </p>
              <DeclarativeSlot
                standardPageId="page_12_solution_selection"
                instanceId="inst_reason_text"
              />
              <div className={styles.characterCount}>
                <span className={reasonText.trim().length >= 4 ? styles.valid : styles.invalid}>
                  {reasonText.length}/500 字符
                </span>
                {reasonText.trim().length < 4 && (
                  <span className={styles.countHint}>(至少4个字)</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </HoneyAssemblyProvider>
  );
};

export default Page13HoneySolution;
