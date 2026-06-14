import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// honey page_12 (E1_CHART_PLAN_DECISION). Chart evidence + dynamic plan table (temperature +
// water content) + reason text + best solution star. Theme: temperature + water content
// (banana parity: variety + temperature). param_id uses structural slots plan_param_1/2.
const TEMPERATURE_CHOICES = [25, 30, 35, 40, 45];
const WATER_CONTENT_CHOICES = [15, 17, 19, 21];

interface PlanRow {
  rowId: string;
  temperature: string;
  waterContent: string;
  isBest: boolean;
}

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

  const [rows, setRows] = useState<PlanRow[]>([]);
  const reasonText = (answers.Q8_理由 as string) || '';

  const addRow = () => {
    const rowId = `page_12_solution_selection_row_${Date.now()}`;
    const newRow: PlanRow = { rowId, temperature: '', waterContent: '', isBest: false };
    const nextRows = [...rows, newRow];
    setRows(nextRows);
    traceLogger?.addRow(rowId, {});
    syncTable(nextRows);
  };

  const deleteRow = (rowId: string) => {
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

  const syncTable = (currentRows: PlanRow[]) => {
    const hasValidRow = currentRows.some(
      r => r.temperature !== '' && r.waterContent !== ''
    );
    collectAnswer({
      targetElement: 'Q8_方案表格',
      value: hasValidRow ? JSON.stringify(currentRows) : '',
    });
  };

  const handleReasonChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    collectAnswer({ targetElement: 'Q8_理由', value: event.target.value });
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>12</div>
        <h1 className={styles.title}>方案选择</h1>
      </div>
      <div className={styles.glassCard}>
        <p className={styles.guideText}>根据实验数据，选择你认为最优的温度与含水量组合：</p>

        <div style={{ marginBottom: 16 }}>
          <p className={styles.contentText} style={{ fontWeight: 600 }}>温度 × 含水量 落球时间（证据图）：</p>
          <div
            style={{
              height: 120,
              background: '#fef9ee',
              border: '1px dashed #f59e0b',
              borderRadius: 8,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#92400e',
            }}
            onMouseEnter={() =>
              traceLogger?.chartHover('chart_evidence_1', 'temp_35_water_15', {
                hover_ms: 700,
                data_snapshot: { temperature: 35, waterContent: 15, fallTime: 4.8 },
              })
            }
          >
            折线图证据区
          </div>
        </div>

        <div style={{ marginBottom: 16 }}>
          <p className={styles.contentText} style={{ fontWeight: 600 }}>方案表：</p>
          {rows.map(row => (
            <div
              key={row.rowId}
              style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}
            >
              <select
                value={row.temperature}
                onChange={e => updateRow(row.rowId, 'temperature', e.target.value)}
              >
                <option value="">温度</option>
                {TEMPERATURE_CHOICES.map(t => (
                  <option key={t} value={t}>{t}℃</option>
                ))}
              </select>
              <select
                value={row.waterContent}
                onChange={e => updateRow(row.rowId, 'waterContent', e.target.value)}
              >
                <option value="">含水量</option>
                {WATER_CONTENT_CHOICES.map(w => (
                  <option key={w} value={w}>{w}%</option>
                ))}
              </select>
              <label className={styles.optionLabel}>
                <input
                  type="checkbox"
                  checked={row.isBest}
                  onChange={() => toggleBest(row.rowId)}
                />
                <span>最佳</span>
              </label>
              <button type="button" onClick={() => deleteRow(row.rowId)}>
                删除
              </button>
            </div>
          ))}
          <button type="button" onClick={addRow} className={styles.executeButton}>
            添加方案行
          </button>
        </div>

        <div className={styles.inputGroup}>
          <label className={styles.inputLabel}>请说明理由</label>
          <textarea
            className={styles.textInput}
            value={reasonText}
            onChange={handleReasonChange}
            maxLength={500}
            placeholder="请说明你选择该方案的理由"
            data-testid="honey-reason-input"
          />
        </div>
      </div>
    </div>
  );
};

export default Page13HoneySolution;
