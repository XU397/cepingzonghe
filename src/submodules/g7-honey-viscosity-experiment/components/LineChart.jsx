/**
 * LineChart - 折线图可视化组件（UTF-8 clean）
 */

import { useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import styles from '../styles/LineChart.module.css';

// 基于提供的表格数据生成图表数据
const generateChartData = (temperatureRange, waterContentOptions) => {
  // 数据来源于附件图中的表格
  const tableData = {
    25: { 15: 16.5, 17: 5.7, 19: 2.9, 21: 1.5 },
    30: { 15: 8.6, 17: 3.1, 19: 1.6, 21: 1.1 },
    35: { 15: 4.8, 17: 1.8, 19: 1.0, 21: 0.7 },
    40: { 15: 2.7, 17: 1.1, 19: 0.6, 21: 0.4 },
    45: { 15: 1.6, 17: 0.7, 19: 0.4, 21: 0.3 },
  };

  return temperatureRange.map(temperature => {
    const dataPoint = { temperature };

    waterContentOptions.forEach(waterContent => {
      const fallTime = tableData[temperature]?.[waterContent];
      if (fallTime !== undefined) {
        dataPoint[`${waterContent}%`] = fallTime;
      }
    });

    return dataPoint;
  });
};

const CustomTooltip = ({ active, payload, label, onDataPointFocus, onDataPointBlur }) => {
  const prevActiveRef = useRef(false);

  useEffect(() => {
    if (active && !prevActiveRef.current && onDataPointFocus) {
      onDataPointFocus({
        target: '折线图数据点',
        value: `温度: ${label}°C`,
        time: new Date().toISOString(),
      });
    }
    if (!active && prevActiveRef.current && onDataPointBlur) {
      onDataPointBlur({
        target: '折线图数据点',
        value: '数据点失焦',
        time: new Date().toISOString(),
      });
    }
    prevActiveRef.current = active;
  }, [active, label, onDataPointFocus, onDataPointBlur]);

  if (active && payload && payload.length) {
    return (
      <div className={styles.customTooltip}>
        <p className={styles.tooltipLabel}>温度: {label}°C</p>
        {payload.map((entry, index) => (
          <p
            key={`tooltip-${entry.name}-${index}`}
            className={styles.tooltipItem}
            style={{ color: '#344154', borderLeft: `3px solid ${entry.color}`, paddingLeft: 8 }}
          >
            {entry.name}: {Number(entry.value).toFixed(1)}秒
          </p>
        ))}
      </div>
    );
  }
  return null;
};

CustomTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.array,
  label: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onDataPointFocus: PropTypes.func,
  onDataPointBlur: PropTypes.func,
};

const LineChart = ({
  temperatureRange = [25, 30, 35, 40, 45],
  waterContentOptions = [15, 17, 19, 21],
  width = '100%',
  height = /** @type {number | string} */ (400),
  showLegend = true,
  showGrid = true,
  onChartFocus,
  onChartBlur,
  onDataPointFocus,
  onDataPointBlur,
}) => {
  const chartData = generateChartData(temperatureRange, waterContentOptions);

  const colorMap = {
    '15%': '#8884d8',
    '17%': '#82ca9d',
    '19%': '#ffc658',
    '21%': '#ff7300',
  };

  const handleMouseEnter = () => {
    if (onChartFocus) {
      onChartFocus({
        target: '折线图',
        value: '图表聚焦',
        time: new Date().toISOString(),
      });
    }
  };

  const handleMouseLeave = () => {
    if (onChartBlur) {
      onChartBlur({
        target: '折线图',
        value: '图表失焦',
        time: new Date().toISOString(),
      });
    }
  };

  return (
    <div
      className={styles.container}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      role="img"
      aria-label="温度含水量与落球时间关系折线图"
    >
      <div className={styles.chartHeader}>
        <h3 className={styles.chartTitle}>温度、含水量与落球时间的关系</h3>
        <p className={styles.chartSubtitle}>横轴: 环境温度(°C) · 纵轴: 小球下落时间(秒)</p>
      </div>

      <div className={styles.plotArea}>
      <ResponsiveContainer width={width} height={height}>
        <RechartsLineChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
          {showGrid && <CartesianGrid strokeDasharray="3 3" stroke="#e8e8e8" />}

          <XAxis
            dataKey="temperature"
            label={{
              value: '温度 (°C)',
              position: 'insideBottom',
              offset: -10,
              style: { fontSize: 16, fontWeight: 600, fill: '#595959' },
            }}
            tick={{ fontSize: 16, fill: '#586779' }}
            stroke="#d9d9d9"
          />

          <YAxis
            label={{
              value: '下落时间 (秒)',
              angle: -90,
              position: 'insideLeft',
              offset: 0,
              style: { fontSize: 16, fontWeight: 600, fill: '#595959' },
            }}
            tick={{ fontSize: 16, fill: '#586779' }}
            stroke="#d9d9d9"
            domain={[0, 'auto']}
            ticks={[0, 2, 4, 6, 8, 10, 12, 14, 16, 18]}
          />

          <Tooltip
            content={
              <CustomTooltip
                onDataPointFocus={onDataPointFocus}
                onDataPointBlur={onDataPointBlur}
              />
            }
          />
          {showLegend && (
            <Legend
              verticalAlign="top"
              height={64}
              formatter={value => <span style={{ color: '#344154' }}>{value}</span>}
              wrapperStyle={{ fontSize: 18, fontWeight: 600 }}
              iconType="line"
            />
          )}

          {waterContentOptions.map(wc => (
            <Line
              key={wc}
              type="monotone"
              dataKey={`${wc}%`}
              name={`含水量${wc}%`}
              stroke={colorMap[`${wc}%`] || '#1890ff'}
              strokeWidth={3}
              dot={{ r: 5, fill: colorMap[`${wc}%`], stroke: 'white', strokeWidth: 2 }}
              activeDot={{ r: 7, fill: colorMap[`${wc}%`], stroke: 'white', strokeWidth: 3 }}
              animationDuration={1200}
              animationEasing="ease-in-out"
            />
          ))}
        </RechartsLineChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
};

LineChart.propTypes = {
  temperatureRange: PropTypes.arrayOf(PropTypes.number),
  waterContentOptions: PropTypes.arrayOf(PropTypes.number),
  width: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  height: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  showLegend: PropTypes.bool,
  showGrid: PropTypes.bool,
  onChartFocus: PropTypes.func,
  onChartBlur: PropTypes.func,
  onDataPointFocus: PropTypes.func,
  onDataPointBlur: PropTypes.func,
};

export default LineChart;
