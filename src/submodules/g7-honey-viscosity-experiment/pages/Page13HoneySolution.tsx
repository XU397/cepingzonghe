import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page13HoneySolution.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import LineChart from '../components/LineChart';

// honey page_12 (E1_CHART_PLAN_DECISION). Chart evidence + dynamic plan table (temperature +
// water content) + reason text + best solution star. Layout mirrors legacy Page14_Solution:
// leftPanel (LineChart) + rightPanel (dynamicTable + reasonCard).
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
  const traceLogger = useTracePageStart({
    pageId: 'honey_solution' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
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

  const handleReasonChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    collectAnswer({ targetElement: 'Q8_理由', value: event.target.value });
  };

  return (
    <div className={styles.pageContainer}>
      <header className={styles.header}>
        <div className={styles.badge}>12</div>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>蜂蜜变稀：选择最佳方案</h1>
          <p className={styles.subtitle}>
            经实验，小明绘制了温度、含水量与落球时间的关系图（见左下角图）。
            若小钢球在小明家变稀后的蜂蜜中下落时间为2秒，请根据折线图，将所有可能的温度和含水量的组合选入右下方表格中。
            选择完成后，在你认为最可能的存放环境前点亮⭐，并在下方方框内，简要说明选择该组合的理由。
          </p>
        </div>
      </header>

      <div className={styles.contentLayout}>
        {/* 左侧：折线图 */}
        <div className={styles.leftPanel}>
          <LineChart
            temperatureRange={TEMPERATURE_CHOICES}
            waterContentOptions={WATER_CONTENT_CHOICES}
            height={500}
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
              点击&quot;新增&quot;按钮可以添加多个方案，点击&quot;删除&quot;按钮可以删去该方案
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
              请解释你为什么选择这些温度和含水量组合（至少4个字）
            </p>
            <textarea
              value={reasonText}
              onChange={handleReasonChange}
              className={styles.reasonTextarea}
              rows={2}
              maxLength={500}
              placeholder="请说明你选择该方案的理由"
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
  );
};

export default Page13HoneySolution;
