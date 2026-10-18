import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getDeclarationPage, G4_TIMELINE_ITEMS } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider } from '../declarative/G4AssemblyPage';
import { TimelineCanvas } from '../components/TimelineCanvas';
import { useTimelineDemo } from '../hooks/useTimelineDemo';
import styles from './Page07_TimelineTutorial.module.css';

/**
 * 拖拽演示（HCI-CP-09 声明式骨架，逻辑页 7 / 提交页码 1.07）。
 *
 * - 正文（任务清单/注释/演示说明/演示区标签）唯一源自任务声明
 *   （page7_description / page7_note / page7_demo_guide /
 *   page7_demo_zone_label，'|' 分节渲染）；
 * - 演示区为 g4 专有部件（TimelineCanvas + useTimelineDemo 系统动画，
 *   对学生只读不可拖拽）；调色板块从声明活动集合构建（宽度=时长×40px）；
 * - 采集语义映射（AC01：演示播放/完成与学生拖拽区别保留）：
 *   旧 DEMO_PLAY（学生点击播放）→ CONTENT_ACTIVATE（actor=student）；
 *   旧 DEMO_COMPLETE + 演示总用时系统填入（旧 INPUT_CHANGE '19'）→
 *   CONTENT_EXPOSE（actor=system，metadata 携带 demo_outcome/总用时）。
 *   学生拖拽只发生在页 8/9（DRAG_* 事件族），本页零 DRAG 事件；
 * - 本页无必答（原任务规则）。
 */

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT = 280;
const INITIAL_Y = 20;
const MAIN_AXIS_Y = 130;
const SUB_AXIS_Y = 190;
const START_X = 40;

/** 演示动画几何（数值配置；活动身份来自声明 itemId，与旧演示一致） */
const DEMO_STEPS = [
  { id: 'task-1', x: START_X, y: MAIN_AXIS_Y },
  { id: 'task-2', x: START_X + 40, y: MAIN_AXIS_Y },
  { id: 'task-4', x: START_X + 40, y: SUB_AXIS_Y },
  { id: 'task-5', x: START_X + 40 + 400, y: MAIN_AXIS_Y },
  { id: 'task-3', x: START_X + 40 + 400 + 240, y: MAIN_AXIS_Y },
];

/** 演示示例总用时数值——与声明 page7_demo_guide 正文示例总用时
 * 经 declaration.test 一致性锚定（避免两处分叉） */
const DEMO_TOTAL_MINUTES = '19';

/** 调色板序号符号（orderIndex → 展示符号，呈现层映射） */
const ORDER_SYMBOLS = ['①', '②', '③', '④', '⑤'];

const TASK_COLOR_CLASSES = [
  styles.taskBlue,
  styles.taskOrange,
  styles.taskGray,
  styles.taskGreen,
  styles.taskPink,
];

const declarationBodySections = fieldId => {
  const page = getDeclarationPage('timeline-planning-tutorial');
  const body = page?.instances.find(instance => instance.fieldId === fieldId)?.content?.body || '';
  return body.split('|');
};

function TimelineTutorialPage() {
  const { state, pageNumber, flowContext } = useG4Context();
  const [totalTime, setTotalTime] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const svgRef = useRef(null);
  const timeInputRef = useRef(null);

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'timeline-planning-tutorial',
    pageNumber,
    flowContext,
  });

  const descriptionSections = useMemo(() => declarationBodySections('page7_description'), []);
  const noteText = useMemo(() => declarationBodySections('page7_note').join(''), []);
  const guideSections = useMemo(() => declarationBodySections('page7_demo_guide'), []);
  const demoZoneLabel = useMemo(
    () => declarationBodySections('page7_demo_zone_label').join(''),
    []
  );
  // 修复轮 F4：页面标题/总用时标签/单位/演示中文案/aria 标签全部从声明
  // 同源渲染（页面源码不维护第二份副本）
  const titleText = useMemo(() => declarationBodySections('page7_title').join(''), []);
  const totalTimeLabel = useMemo(
    () => declarationBodySections('page7_total_time_label').join(''),
    []
  );
  const minutesUnit = useMemo(() => declarationBodySections('page7_minutes_unit').join(''), []);
  const demoInProgressText = useMemo(
    () => declarationBodySections('page7_demo_in_progress').join(''),
    []
  );
  const demoCanvasAria = useMemo(
    () => declarationBodySections('page7_demo_canvas_aria').join(''),
    []
  );
  const timeInputAria = useMemo(
    () => declarationBodySections('page7_time_input_aria').join(''),
    []
  );
  // 按钮文案与正文同源（演示说明分节第 2 段即「播放演示」）
  const playLabel = guideSections[1] || '';
  const guideEndIndex = (guideSections[2] || '').indexOf(`${DEMO_TOTAL_MINUTES}${minutesUnit}`);

  // 调色板块从声明活动集合构建（宽度=时长×40px；符号按展示序）
  const initialBlocks = useMemo(() => {
    let currentX = 40;
    const gap = 20;
    return G4_TIMELINE_ITEMS.map((item, index) => {
      const width = item.durationMinutes * 40;
      const block = {
        id: item.itemId,
        label: ORDER_SYMBOLS[index] ?? item.label,
        duration: item.durationMinutes,
        width,
        x: currentX,
        y: INITIAL_Y,
      };
      currentX += width + gap;
      return block;
    });
  }, []);

  const {
    blocks: demoBlocks,
    isPlaying,
    cursor,
    updateBlocksRef,
    playDemo,
    animateCursor,
    wait,
  } = useTimelineDemo(CANVAS_WIDTH, CANVAS_HEIGHT);

  useEffect(() => {
    updateBlocksRef(demoBlocks);
  }, [demoBlocks, updateBlocksRef]);

  const getInputSvgPosition = useCallback(() => {
    if (!svgRef.current || !timeInputRef.current) {
      return null;
    }
    const svgRect = svgRef.current.getBoundingClientRect();
    const inputRect = timeInputRef.current.getBoundingClientRect();
    const x =
      ((inputRect.left + inputRect.width / 2 - svgRect.left) / svgRect.width) * CANVAS_WIDTH;
    const y =
      ((inputRect.top + inputRect.height / 2 - svgRect.top) / svgRect.height) * CANVAS_HEIGHT;
    return { x, y };
  }, []);

  const handlePlayDemo = useCallback(async () => {
    if (isPlaying) return;

    const onDemoStart = () => {
      setTotalTime('');
      setIsTyping(false);
      // 学生主动激活演示（AC01：与学生拖拽/系统呈现经事件族+actor 区分）
      traceLogger?.contentActivate('page7_demo_guide', 'content', {
        actor: 'student',
        material: 'demo_play',
      });
    };

    const onTimeInput = async () => {
      const inputPos = getInputSvgPosition();
      if (inputPos) {
        if (!(await animateCursor(inputPos.x, inputPos.y, 560))) return;
      }
      if (timeInputRef.current) {
        timeInputRef.current.focus({ preventScroll: true });
      }
      setIsTyping(true);
      setTotalTime('');
      // 点击后将演示指针移开，保证逐位出现的数字不被指针遮挡。
      if (inputPos && !(await animateCursor(inputPos.x + 55, inputPos.y + 22, 180))) return;
      if (!(await wait(450))) return;
      setTotalTime('1');
      if (!(await wait(600))) return;
      setTotalTime(DEMO_TOTAL_MINUTES);
      if (!(await wait(600))) return;
      setIsTyping(false);
      timeInputRef.current?.blur();
    };

    const onDemoComplete = () => {
      // 演示完成为系统呈现（含示例总用时，非学生作答）
      traceLogger?.emit(
        'CONTENT_EXPOSE',
        { content_id: 'page7_demo_guide' },
        {
          targetId: 'page7_demo_guide',
          targetType: 'content',
          metadata: {
            actor: 'system',
            demo_outcome: 'timeline_demo_completed',
            total_minutes: DEMO_TOTAL_MINUTES,
          },
        }
      );
    };

    await playDemo(initialBlocks, DEMO_STEPS, onDemoStart, onDemoComplete, onTimeInput);
  }, [isPlaying, initialBlocks, playDemo, animateCursor, wait, getInputSvgPosition, traceLogger]);

  const solutionZones = [
    {
      key: 'demo-zone',
      mainY: MAIN_AXIS_Y,
      subY: SUB_AXIS_Y,
      label: demoZoneLabel,
      showTimeInput: false,
    },
  ];

  return (
    <G4AssemblyProvider pageId="timeline-planning-tutorial" traceLogger={traceLogger}>
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <span className={styles.titleBadge}>6</span>
            <h1 className={styles.title}>{titleText}</h1>
          </div>
          <p className={styles.description}>
            {descriptionSections[0]}
            {descriptionSections.slice(1, 6).map((section, index) => (
              <span key={section} className={TASK_COLOR_CLASSES[index]}>
                {section}
              </span>
            ))}
            {descriptionSections[6]}
          </p>
          <p className={styles.note}>{noteText}</p>
          <p className={`${styles.note} ${styles.noteWithBtn}`}>
            {guideSections[0]} <span className={styles.inlinePlayBtn}>{playLabel}</span>{' '}
            {guideEndIndex < 0 ? (
              guideSections[2]
            ) : (
              <>
                {guideSections[2].slice(0, guideEndIndex)}
                <span className={styles.keepTogether}>{guideSections[2].slice(guideEndIndex)}</span>
              </>
            )}
          </p>
        </div>

        <div className={styles.demoArea}>
          <div className={styles.svgPanel}>
            <TimelineCanvas
              ref={svgRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              initialBlocks={initialBlocks}
              placedBlocks={demoBlocks}
              cursor={cursor}
              solutionZones={solutionZones}
              disabled={true}
              svgProps={{
                className: styles.svgCanvas,
                'aria-label': demoCanvasAria,
              }}
            />

            <div className={`${styles.totalTime} ${isTyping ? styles.typing : ''}`}>
              <label htmlFor="timeline-total-time">{totalTimeLabel}</label>
              <span className={styles.inputShell} data-demo-typing={isTyping || undefined}>
                <input
                  id="timeline-total-time"
                  ref={timeInputRef}
                  className={styles.timeInput}
                  value={totalTime}
                  readOnly
                  aria-label={timeInputAria}
                  placeholder="--"
                />
                {isTyping && (
                  <span
                    aria-hidden="true"
                    className={styles.typingCaret}
                    style={{ left: `calc(50% + ${totalTime.length * 7}px)` }}
                  />
                )}
              </span>
              <span>{minutesUnit}</span>
            </div>
          </div>
        </div>

        <div className={styles.controls}>
          <button
            type="button"
            className={styles.playBtn}
            onClick={handlePlayDemo}
            disabled={isPlaying}
          >
            {isPlaying ? demoInProgressText : playLabel}
          </button>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default TimelineTutorialPage;
