import { QUESTION_OPTIONS_MAP, QUESTION_TEXT_MAP, resolveOptionId } from '../mapping';
import { HEIGHT_LEVELS, WIND_SPEED_DATA, ANIMATION_DURATION } from '../constants/windSpeedData';
import React, { useState, useEffect, useRef } from 'react';
import { usePvSandContext } from '../context/PvSandContext';
import EventTypes from '@shared/services/submission/eventTypes.js';
import WindSpeedometer from '../components/WindSpeedometer';
import styles from '../styles/Page07_Experiment2.module.css';

const Page07Experiment2: React.FC = () => {
  const {
    logOperation,
    setPageStartTime,
    collectAnswer,
    updateExperimentState,
    answers,
    getPagePrefix
  } = usePvSandContext();

  const targetPrefix = getPagePrefix();
  const q3Target = `${targetPrefix}Q3_风速分析`;

  const [selectedOption, setSelectedOption] = useState<string>('');
  const [heightIndex, setHeightIndex] = useState(0); // 0: 0cm, 1: 20cm, 2: 50cm, 3: 100cm
  const [withPanelSpeed, setWithPanelSpeed] = useState(0);
  const [withoutPanelSpeed, setWithoutPanelSpeed] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [showError, setShowError] = useState(false);
  const pageInitializedRef = useRef(false);

  const heightOptions = [0, ...HEIGHT_LEVELS];
  const currentHeight = heightOptions[heightIndex];
  const sample = useRef<ReturnType<typeof setTimeout> | undefined>();
  useEffect(() => () => clearTimeout(sample.current), []);

  const options = Object.values(QUESTION_OPTIONS_MAP.Q3);

  // Initialize from saved answers
  useEffect(() => {
    const savedAnalysis = answers['experiment2Analysis'];
    if (savedAnalysis && typeof savedAnalysis === 'string') {
      const id = resolveOptionId('Q3', savedAnalysis);
      if (id) setSelectedOption(QUESTION_OPTIONS_MAP.Q3[id]);
    }
  }, []);

  // Listen for validation errors from frame
  useEffect(() => {
    const handleValidationError = () => {
      setShowError(true);
      logOperation({
        targetElement: `${targetPrefix}下一页按钮`,
        eventType: EventTypes.CLICK_BLOCKED,
        value: {
          reason: 'radio_select_required',
          missing: ['Q3_风速分析'],
          timestamp: new Date().toISOString(),
        },
        time: new Date().toISOString(),
      });
      // Auto-hide error after 3 seconds
      setTimeout(() => setShowError(false), 3000);
    };

    window.addEventListener('pv-sand-validation-error', handleValidationError);
    return () => {
      window.removeEventListener('pv-sand-validation-error', handleValidationError);
    };
  }, [targetPrefix, logOperation]);

  useEffect(() => {
    if (pageInitializedRef.current) {
      return;
    }
    pageInitializedRef.current = true;

    const startTime = new Date();
    setPageStartTime(startTime);
  }, [setPageStartTime]);

  const handleOptionSelect = (option: string) => {
    setSelectedOption(option);

    collectAnswer({
      targetElement: 'experiment2Analysis',
      value: option
    });

    // 获取选项索引并格式化为规范格式
    const optionIndex = options.indexOf(option);
    const optionLabel = String.fromCharCode(65 + optionIndex); // A, B, C, D
    const formattedValue = `${optionLabel}. ${option}`;

    logOperation({
      targetElement: q3Target,
      eventType: EventTypes.RADIO_SELECT,
      value: formattedValue,
      time: new Date().toISOString()
    });
  };

  const handleHeightChange = (delta: number) => {
    if (isRunning) return;
    setWithPanelSpeed(0);
    setWithoutPanelSpeed(0);
    const newIndex = Math.max(0, Math.min(3, heightIndex + delta));
    setHeightIndex(newIndex);

    logOperation({
      targetElement: `${targetPrefix}高度调节`,
      eventType: EventTypes.SIMULATION_OPERATION,
      value: {
        action: 'adjust_height',
        toHeight: heightOptions[newIndex],
      },
      time: new Date().toISOString()
    });
  };

  const handleReset = () => {
    clearTimeout(sample.current);
    sample.current = undefined;
    setIsRunning(false);
    setWithPanelSpeed(0);
    setWithoutPanelSpeed(0);
    setHeightIndex(0); // 重置为0cm

    logOperation({
      targetElement: `${targetPrefix}重置按钮`,
      eventType: EventTypes.SIMULATION_OPERATION,
      value: '重置实验',
      time: new Date().toISOString()
    });
  };

  const handleStart = () => {
    if (sample.current !== undefined || !currentHeight) return;
    setWithPanelSpeed(0);
    setWithoutPanelSpeed(0);
    setIsRunning(true);
    logOperation({
      targetElement: `${targetPrefix}开始按钮`,
      eventType: EventTypes.SIMULATION_TIMING_STARTED,
      value: {
        height: currentHeight,
        context: 'experiment_task2',
      },
      time: new Date().toISOString()
    });

    sample.current = setTimeout(() => {
      sample.current = undefined;
      setWithPanelSpeed(WIND_SPEED_DATA[currentHeight].withPanel);
      setWithoutPanelSpeed(WIND_SPEED_DATA[currentHeight].noPanel);
      setIsRunning(false);
      updateExperimentState({ collectedData: {
        heightLevel: currentHeight,
        withPanelSpeed: WIND_SPEED_DATA[currentHeight].withPanel,
        noPanelSpeed: WIND_SPEED_DATA[currentHeight].noPanel,
        timestamp: new Date().toISOString(),
      } });

      logOperation({
        targetElement: `${targetPrefix}模拟结果`,
        eventType: EventTypes.SIMULATION_RUN_RESULT,
        value: {
          height: currentHeight,
          withPanelSpeed: WIND_SPEED_DATA[currentHeight].withPanel,
          withoutPanelSpeed: WIND_SPEED_DATA[currentHeight].noPanel,
        },
        time: new Date().toISOString(),
      });
    }, ANIMATION_DURATION);
  };

  return (
    <div className={styles.container}>
      {/* 页面标题 */}
      <h1 className={styles.pageTitle}>光伏治沙</h1>
      {/* 左侧：实验面板 */}
      <div className={styles.leftPanel}>
        <div className={styles.experimentContainer}>
          <div className={styles.experimentUnit}>
            <div className={styles.panelHeader}>
              <span className={styles.panelTitle}>有光伏板</span>
              <span className={styles.panelTitle}>无光伏板</span>
            </div>

            <div className={styles.windDisplay}>
              <svg viewBox="0 0 600 400" className={styles.windSimulator}>
                {/* 渐变定义 */}
                <defs>
                  {/* 天空渐变 */}
                  <linearGradient id="skyGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#87CEEB" />
                    <stop offset="100%" stopColor="#FFF8DC" />
                  </linearGradient>
                  {/* 沙丘渐变 */}
                  <linearGradient id="sandGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#F4C430" />
                    <stop offset="100%" stopColor="#DAA520" />
                  </linearGradient>
                  {/* 太阳光芒渐变 */}
                  <radialGradient id="sunGlow">
                    <stop offset="0%" stopColor="#FFD700" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#FFA500" stopOpacity="0" />
                  </radialGradient>
                  {/* 按钮渐变 */}
                  <linearGradient id="resetGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#FF8C42" />
                    <stop offset="100%" stopColor="#FF6B35" />
                  </linearGradient>
                  <linearGradient id="startGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#4CAF50" />
                    <stop offset="100%" stopColor="#388E3C" />
                  </linearGradient>
                </defs>

                {/* 天空背景 */}
                <rect x="0" y="0" width="600" height="280" fill="url(#skyGradient)" />

                {/* 太阳 */}
                <g transform="translate(500, 50)">
                  <circle cx="0" cy="0" r="35" fill="url(#sunGlow)" />
                  <circle cx="0" cy="0" r="25" fill="#FFD700" />
                </g>

                {/* 云朵 */}
                <g opacity="0.6">
                  <ellipse cx="100" cy="60" rx="30" ry="15" fill="#FFFFFF" />
                  <ellipse cx="120" cy="55" rx="35" ry="18" fill="#FFFFFF" />
                  <ellipse cx="140" cy="60" rx="28" ry="14" fill="#FFFFFF" />
                </g>

                {/* 远处的沙丘 */}
                <path d="M 0 220 Q 100 180 200 220 T 400 220 T 600 220 L 600 300 L 0 300 Z"
                  fill="#E6BE8A" opacity="0.4" />
                <path d="M 0 240 Q 150 200 300 240 T 600 240 L 600 300 L 0 300 Z"
                  fill="#DEB887" opacity="0.5" />

                {/* 主沙丘地面 */}
                <path d="M 0 280 Q 150 265 300 280 T 600 280 L 600 300 L 0 300 Z"
                  fill="url(#sandGradient)" />

                {/* 沙丘纹理线条 */}
                <path d="M 50 275 Q 100 270 150 275" stroke="#D4A76A" strokeWidth="1" fill="none" opacity="0.4" />
                <path d="M 200 278 Q 250 273 300 278" stroke="#D4A76A" strokeWidth="1" fill="none" opacity="0.4" />
                <path d="M 350 276 Q 400 271 450 276" stroke="#D4A76A" strokeWidth="1" fill="none" opacity="0.4" />

                {/* 沙漠植物 - 左侧 */}
                <g transform="translate(50, 270)">
                  <ellipse cx="0" cy="0" rx="8" ry="4" fill="#8B7355" />
                  <path d="M -3 -2 Q -5 -8 -3 -12 M 0 -2 Q 0 -10 0 -15 M 3 -2 Q 5 -8 3 -12"
                    stroke="#556B2F" strokeWidth="1.5" fill="none" />
                </g>

                {/* 沙漠植物 - 右侧 */}
                <g transform="translate(530, 268)">
                  <ellipse cx="0" cy="0" rx="6" ry="3" fill="#8B7355" />
                  <path d="M -2 -2 Q -3 -6 -2 -10 M 2 -2 Q 3 -6 2 -10"
                    stroke="#556B2F" strokeWidth="1.5" fill="none" />
                </g>

                {/* 风速仪 (左侧有板) */}
                <WindSpeedometer
                  x={150}
                  speed={(isRunning && currentHeight > 0) ? WIND_SPEED_DATA[currentHeight].withPanel : 0}
                  isSpinning={isRunning && currentHeight > 0}
                  heightPercent={currentHeight}
                  showPanel={true}
                  size={{ width: 200, height: 300 }}
                />
                {/* 风速仪 (右侧无板) */}
                <WindSpeedometer
                  x={450}
                  speed={(isRunning && currentHeight > 0) ? WIND_SPEED_DATA[currentHeight].noPanel : 0}
                  isSpinning={isRunning && currentHeight > 0}
                  heightPercent={currentHeight}
                  showPanel={false}
                  size={{ width: 200, height: 300 }}
                />

                {/* 地面遮挡层 (沙漠色遮挡，模拟杆子插入地下) - 加高遮挡灰色杆子 */}
                <rect x="0" y="282" width="600" height="118" fill="#DAA520" />
                <rect x="0" y="282" width="600" height="3" fill="#D4A76A" opacity="0.5" />

                {/* 风速标签和显示框 */}
                <text x="300" y="310" textAnchor="middle" fill="#333" fontSize="14" fontWeight="500">风速</text>

                {/* 风速显示框 - 左侧（有板区）*/}
                <g transform="translate(150, 318)">
                  <rect x="-40" y="0" width="80" height="32" fill="#c8e6c9" stroke="#81c784" strokeWidth="2" rx="4" />
                  <text x="0" y="21" textAnchor="middle" fill="#333" fontSize="15" fontWeight="600">
                    {withPanelSpeed > 0 ? `${withPanelSpeed}m/s` : '未测量'}
                  </text>
                </g>

                {/* 风速显示框 - 右侧（无板区）*/}
                <g transform="translate(450, 318)">
                  <rect x="-40" y="0" width="80" height="32" fill="#c8e6c9" stroke="#81c784" strokeWidth="2" rx="4" />
                  <text x="0" y="21" textAnchor="middle" fill="#333" fontSize="15" fontWeight="600">
                    {withoutPanelSpeed > 0 ? `${withoutPanelSpeed}m/s` : '未测量'}
                  </text>
                </g>

                {/* 控制面板 - 新布局：重置 - 减号 - 高度 - 加号 - 开始 */}
                <g transform="translate(300, 375)">
                  {/* 重置按钮（左侧）*/}
                  <g onClick={handleReset} style={{ cursor: 'pointer' }}>
                    <rect x="-150" y="-12" width="60" height="28" fill="url(#resetGradient)" rx="5" />
                    <text x="-120" y="7" textAnchor="middle" fill="white" fontSize="13" fontWeight="500">重置</text>
                  </g>

                  {/* 减号按钮 */}
                  <g onClick={() => heightIndex > 0 && handleHeightChange(-1)}
                    opacity={heightIndex <= 0 ? 0.3 : 1}
                    style={{ cursor: heightIndex <= 0 ? 'not-allowed' : 'pointer' }}>
                    <rect x="-70" y="-12" width="28" height="28" fill="transparent" stroke="#333" strokeWidth="2" rx="4" />
                    <text x="-56" y="7" textAnchor="middle" fill="#333" fontSize="18" fontWeight="600">−</text>
                  </g>

                  {/* 高度显示（居中）*/}
                  <rect x="-35" y="-12" width="70" height="28" fill="#333" rx="4" />
                  <text x="0" y="9" textAnchor="middle" fill="white" fontSize="14" fontWeight="600">{currentHeight}cm</text>

                  {/* 加号按钮 */}
                  <g onClick={() => heightIndex < 3 && handleHeightChange(1)}
                    opacity={heightIndex >= 3 ? 0.3 : 1}
                    style={{ cursor: heightIndex >= 3 ? 'not-allowed' : 'pointer' }}>
                    <rect x="42" y="-12" width="28" height="28" fill="transparent" stroke="#333" strokeWidth="2" rx="4" />
                    <text x="56" y="7" textAnchor="middle" fill="#333" fontSize="18" fontWeight="600">+</text>
                  </g>

                  {/* 开始按钮（右侧）*/}
                  <g onClick={handleStart}
                    opacity={isRunning || !currentHeight ? 0.6 : 1}
                    style={{ cursor: isRunning || !currentHeight ? 'not-allowed' : 'pointer', pointerEvents: isRunning || !currentHeight ? 'none' : 'auto' }}>
                    <rect x="90" y="-12" width="60" height="28"
                      fill={isRunning || !currentHeight ? '#999' : 'url(#startGradient)'} rx="5" />
                    <text x="120" y="7" textAnchor="middle" fill="white" fontSize="13" fontWeight="500">开始</text>
                  </g>
                </g>
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* 右侧：问题区 */}
      <div className={styles.rightPanel}>
        <h2 className={styles.panelTitle}>问题 3</h2>
        <div className={styles.questionCard}>
          <p className={styles.questionText}>
            {QUESTION_TEXT_MAP.Q3.replace('问题3：', '')}
          </p>
          <div className={styles.optionsContainer}>
            {options.map((option, index) => (
              <button
                key={index}
                className={`${styles.optionButton} ${selectedOption === option ? styles.optionSelected : ''}`}
                onClick={() => handleOptionSelect(option)}
              >
                <span className={styles.optionLabel}>{String.fromCharCode(65 + index)}</span>
                <span className={styles.optionText}>{option}</span>
              </button>
            ))}
          </div>
          {showError && (
            <div className={styles.errorMessage}>
              请选择一个选项
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Page07Experiment2;
