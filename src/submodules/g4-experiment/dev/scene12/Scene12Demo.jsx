import React, { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import StoryDialogue from '../narrative/StoryDialogue';
import { AVATARS, BACKGROUND, CHARACTER_POSES } from '../scene02/scene02Assets';
import hintLightbulb from '../assets-web/icons/hint-lightbulb.webp';
import styles from './Scene12Demo.module.css';
import {
  getScene12Reaction,
  SCENE12_DIALOGUE,
  SCENE12_DISPLAY,
  SCENE12_HANDOFF,
  SCENE12_MEMBERS,
  SCENE12_TASKS,
  scene12OccupiedNotice,
} from './scene12Content';
import {
  assignedCount,
  loadScene12Progress,
  persistScene12Progress,
  scene12Reducer,
} from './scene12State';

function SchoolIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M7 21 24 8l17 13M11 19v22h26V19M18 41V29h12v12M4 41h40M24 8V3m0 1h12l-3 4 3 4H24" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 32 40" aria-hidden="true">
      <path d="M16 38S3 23.6 3 15.5a13 13 0 1 1 26 0C29 23.6 16 38 16 38Z" />
      <circle cx="16" cy="15" r="5" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5l14 14M19 5 5 19" />
    </svg>
  );
}

// 拖拽 DataTransfer 的 MIME 标记，drop 侧据此识别来源任务。
const TASK_DRAG_TYPE = 'application/x-g4-scene12-task';

// 已定连线用绿色表达"已建立"，进行中的选中/拖拽用蓝色，只表达操作状态、不表达对错。
const LINE_ESTABLISHED = '#2c8a5a';
const LINE_ACTIVE = '#3b82c4';

// 正式子模块嵌入模式（g4-campus-experiment 场景12 逻辑页）：embedded=true 时不渲染
// 内部 AssessmentPageFrame；onAnswerChange 上报 Q12 任务-队员连线结果；
// onNext 返回 false 时停留在移交页等待重试。
export default function Scene12Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene12Reducer, null, () => loadScene12Progress(localStorage));
  const { view, dialogueIndex, assignments, selectedTaskId, notice } = state;
  const titleRefs = useRef({});
  const boardRef = useRef(null);
  const dotRefs = useRef({ tasks: {}, members: {} });
  const [endpoints, setEndpoints] = useState(null);
  const [drag, setDrag] = useState(null);

  useEffect(() => {
    try {
      persistScene12Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    titleRefs.current[view]?.focus({ preventScroll: true });
  }, [view]);

  // 端点测量：连线端点始终贴合任务/成员卡上的圆点，窗口与布局变化时重算。
  const measureEndpoints = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const boardRect = board.getBoundingClientRect();
    const centerOf = el => {
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2 - boardRect.left,
        y: rect.top + rect.height / 2 - boardRect.top,
      };
    };
    const next = { tasks: {}, members: {} };
    for (const task of SCENE12_TASKS) next.tasks[task.id] = centerOf(dotRefs.current.tasks[task.id]);
    for (const member of SCENE12_MEMBERS) next.members[member.id] = centerOf(dotRefs.current.members[member.id]);
    setEndpoints(next);
  }, []);

  useLayoutEffect(() => {
    if (view !== 'assignment') return undefined;
    measureEndpoints();
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => measureEndpoints());
    observer.observe(board);
    window.addEventListener('resize', measureEndpoints);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measureEndpoints);
    };
  }, [view, measureEndpoints]);

  const handleTaskDotDragStart = (event, taskId) => {
    event.dataTransfer.setData(TASK_DRAG_TYPE, taskId);
    event.dataTransfer.setData('text/plain', taskId);
    event.dataTransfer.effectAllowed = 'move';
    setDrag({ taskId, pointer: null });
  };

  const handleBoardDragOver = event => {
    if (!drag) return;
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    setDrag({ taskId: drag.taskId, pointer: { x: event.clientX - rect.left, y: event.clientY - rect.top } });
  };

  const handleMemberDrop = (event, memberId) => {
    event.preventDefault();
    const taskId = event.dataTransfer.getData(TASK_DRAG_TYPE) || event.dataTransfer.getData('text/plain');
    setDrag(null);
    if (taskId) handleAssign(taskId, memberId);
  };

  const handleDragEnd = () => {
    // 拖到无效位置或取消拖动：不触发 ASSIGN，原分配保持不变。
    setDrag(null);
  };

  const handleMemberClick = memberId => {
    // 等价操作：先点任务再点队员，建立同一条可见连线。
    if (!selectedTaskId) return;
    handleAssign(selectedTaskId, memberId);
  };

  const handleAssign = (taskId, memberId) => {
    onAnswerChange?.({ task_assignments: { ...assignments, [taskId]: memberId } });
    onOperation?.({
      targetElement: `scene12_task_${taskId}`,
      eventType: 'task_drop',
      value: memberId,
    });
    dispatch({ type: 'ASSIGN', taskId, memberId });
  };

  const handleCancelAssignment = taskId => {
    const nextAssignments = { ...assignments };
    delete nextAssignments[taskId];
    onAnswerChange?.({ task_assignments: nextAssignments });
    onOperation?.({
      targetElement: `scene12_task_${taskId}`,
      eventType: 'task_remove',
      value: taskId,
    });
    dispatch({ type: 'CANCEL_ASSIGNMENT', taskId });
  };

  const handleSubmit = () => {
    setDrag(null);
    dispatch({ type: 'SUBMIT_ASSIGNMENT' });
  };

  const handleNext = async () => {
    if (view !== 'handoff') return;
    try {
      persistScene12Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  };

  const setDotRef = (kind, id) => el => {
    dotRefs.current[kind][id] = el;
  };

  const renderChrome = bodyTitle => {
    const stage = (
      <div className={styles.scene}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE12_DISPLAY.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE12_DISPLAY.location}</span></div>
          </header>
          {bodyTitle}
          {notice === 'storageUnavailable' && (
            <p role="alert" className={styles.storageNotice} data-scene12-storage-notice>{SCENE12_DISPLAY.storageUnavailable}</p>
          )}
        </div>
      </div>
    );

    if (embedded) {
      return stage;
    }

    return (
      <AssessmentPageFrame
        className={frameStyles.frame}
        bodyClassName={styles.frameBody}
        navigationMode="hidden"
        showNavigation={false}
        showTimer={false}
        hideNextButton
        autoRecordLifecycle={false}
        showErrorTray={false}
        pageId="g4-campus-scene12-demo"
      >
        {stage}
      </AssessmentPageFrame>
    );
  };

  const heading = currentView => (
    <div className={styles.introHead}>
      <span className={styles.sceneBadge}>{SCENE12_DISPLAY.sceneLabel}</span>
      <h1 className={styles.title} tabIndex={-1} ref={el => { titleRefs.current[currentView] = el; }}>
        {SCENE12_DISPLAY.title}
      </h1>
    </div>
  );

  const characters = (
    <div className={styles.introCharacters} aria-hidden="true">
      <img className={styles.introXiaoming} src={CHARACTER_POSES.xiaoming.active} alt="" />
      <img className={styles.introXiaoli} src={CHARACTER_POSES.xiaoli.neutral} alt="" />
    </div>
  );

  if (view === 'dialogue') {
    return renderChrome(
      <section className={styles.intro} aria-label={SCENE12_DISPLAY.title} data-scene12-phase="dialogue">
        {heading('dialogue')}
        {characters}
        <div className={styles.dialogueWrap}>
          <StoryDialogue
            line={SCENE12_DIALOGUE[dialogueIndex]}
            index={dialogueIndex}
            total={SCENE12_DIALOGUE.length}
            onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })}
            testId="scene12"
            lastLabel={SCENE12_DISPLAY.introCta}
          />
        </div>
      </section>,
    );
  }

  const placed = assignedCount(state);
  const reaction = getScene12Reaction(placed);

  if (view === 'reaction') {
    return renderChrome(
      <section className={styles.intro} aria-label="伙伴回应分工" data-scene12-phase="reaction">
        {heading('reaction')}
        {characters}
        <div className={styles.responsePanel}>
          <div className={styles.assignmentReview} aria-label="本次分工摘要" data-scene12-assignment-review>
            {SCENE12_TASKS.map(task => {
              const member = SCENE12_MEMBERS.find(item => item.id === assignments[task.id]);
              return (
                <p key={task.id} data-scene12-assignment-summary={task.id}>
                  <strong>{task.label}</strong>
                  <span>{task.text}</span>
                  <b>{member?.name ?? '尚未分配'}</b>
                </p>
              );
            })}
          </div>
          <div className={styles.partnerCard} data-scene12-reaction={placed === 0 ? 'empty' : placed === 3 ? 'full' : 'partial'}>
            <img src={AVATARS[reaction.speakerId]} alt="" />
            <div><strong>{reaction.name}</strong><p>{reaction.text}</p></div>
          </div>
          <button type="button" className={styles.nextButton} onClick={() => dispatch({ type: 'CONTINUE_REACTION' })} data-scene12-reaction-next>
            <span>{SCENE12_DISPLAY.reactionNext}</span>
            <ArrowIcon />
          </button>
        </div>
      </section>,
    );
  }

  if (view === 'handoff') {
    return renderChrome(
      <section className={styles.intro} aria-label="出发前的分工约定" data-scene12-phase="handoff">
        {heading('handoff')}
        {characters}
        <div className={styles.handoffCard} data-scene12-handoff>
          <span className={styles.handoffBadge}>{SCENE12_HANDOFF.badge}</span>
          <h2>{SCENE12_HANDOFF.title}</h2>
          <p>{SCENE12_HANDOFF.text}</p>
          <button type="button" className={styles.nextButton} onClick={handleNext} data-scene12-next>
            <span>{SCENE12_HANDOFF.next}</span>
            <ArrowIcon />
          </button>
        </div>
      </section>,
    );
  }

  const occupiedNotice = notice?.startsWith('occupied:') ? notice.split(':') : null;
  const connectedTaskIds = SCENE12_TASKS.filter(task => assignments[task.id]).map(task => task.id);

  return renderChrome(
    <section className={styles.assignment} aria-label={SCENE12_DISPLAY.title} data-scene12-phase="assignment">
      {heading('assignment')}

      <div className={styles.taskPrompt}>
        <p className={styles.taskPromptLead} data-scene12-task-block><strong>{SCENE12_DISPLAY.myTaskLabel}</strong>{SCENE12_DISPLAY.myTaskText}</p>
        <p className={styles.taskPromptMain}>{SCENE12_DISPLAY.taskPrompt}</p>
      </div>

      <div className={styles.board} ref={boardRef} onDragOver={handleBoardDragOver}>
        <svg className={styles.linesLayer} aria-hidden="true">
          {endpoints && connectedTaskIds.map(taskId => {
            const from = endpoints.tasks[taskId];
            const to = endpoints.members[assignments[taskId]];
            if (!from || !to) return null;
            const midX = (from.x + to.x) / 2;
            const path = `M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`;
            return <path key={taskId} className={styles.line} d={path} stroke={LINE_ESTABLISHED} data-scene12-line={taskId} />;
          })}
          {endpoints && drag?.pointer && (() => {
            const from = endpoints.tasks[drag.taskId];
            if (!from) return null;
            const to = drag.pointer;
            const midX = (from.x + to.x) / 2;
            const path = `M ${from.x} ${from.y} C ${midX} ${from.y}, ${midX} ${to.y}, ${to.x} ${to.y}`;
            return <path className={styles.lineActive} d={path} stroke={LINE_ACTIVE} />;
          })()}
        </svg>

        <section className={styles.tasksCol} aria-label={SCENE12_DISPLAY.tasksTitle}>
          <h2 className={`${styles.colTitle} ${styles.colTitleTasks}`}>{SCENE12_DISPLAY.tasksTitle}</h2>
          <div className={styles.tasksList}>
            {SCENE12_TASKS.map(task => {
              const assignedTo = assignments[task.id];
              const selected = selectedTaskId === task.id;
              return (
                <div
                  key={task.id}
                  className={`${styles.taskCard} ${selected ? styles.taskCardSelected : ''}`}
                  data-scene12-task={task.id}
                  data-scene12-assigned={assignedTo || 'none'}
                >
                  <button
                    type="button"
                    className={styles.taskHit}
                    onClick={() => dispatch({ type: 'SELECT_TASK', taskId: task.id })}
                    aria-pressed={selected}
                  >
                    <span className={styles.taskLabel}>{task.label}</span>
                    <span className={styles.taskText}>{task.text}</span>
                  </button>
                  <span
                    className={`${styles.dot} ${styles.dotTask} ${assignedTo ? styles.dotFilled : ''}`}
                    ref={setDotRef('tasks', task.id)}
                    draggable
                    onDragStart={event => handleTaskDotDragStart(event, task.id)}
                    onDragEnd={handleDragEnd}
                    title="拖拽到队员卡完成连线"
                    data-scene12-task-dot={task.id}
                  />
                </div>
              );
            })}
          </div>
        </section>

        <div className={styles.lane} aria-hidden="true">
          <span className={`${styles.colTitle} ${styles.colTitleLane}`}>{SCENE12_DISPLAY.laneTitle}</span>
        </div>

        <section className={styles.membersCol} aria-label={SCENE12_DISPLAY.membersTitle}>
          <h2 className={`${styles.colTitle} ${styles.colTitleMembers}`}>{SCENE12_DISPLAY.membersTitle}</h2>
          <div className={styles.membersList}>
            {SCENE12_MEMBERS.map(member => {
              const heldTask = SCENE12_TASKS.find(task => assignments[task.id] === member.id);
              return (
                <div
                  key={member.id}
                  className={`${styles.memberCard} ${drag ? styles.memberCardReceptive : ''}`}
                  onDragOver={event => event.preventDefault()}
                  onDrop={event => handleMemberDrop(event, member.id)}
                  onClick={() => handleMemberClick(member.id)}
                  onKeyDown={event => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    handleMemberClick(member.id);
                  }}
                  role="button"
                  tabIndex={0}
                  data-scene12-member={member.id}
                  data-scene12-holds={heldTask ? heldTask.id : 'none'}
                >
                  <span
                    className={`${styles.dot} ${styles.dotMember} ${heldTask ? styles.dotFilled : ''}`}
                    ref={setDotRef('members', member.id)}
                    data-scene12-member-dot={member.id}
                  />
                  <img className={styles.memberAvatar} src={AVATARS[member.id]} alt="" />
                  <div className={styles.memberInfo}>
                    <span className={styles.memberName}>{member.name}</span>
                    <span className={styles.memberTraits}>{member.traits}</span>
                  </div>
                  {heldTask && (
                    <span className={styles.memberBadge} data-scene12-member-badge={member.id}>
                      已分配 · {heldTask.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {endpoints && connectedTaskIds.map(taskId => {
          const to = endpoints.members[assignments[taskId]];
          if (!to) return null;
          const task = SCENE12_TASKS.find(item => item.id === taskId);
          // 取消按钮直接落在成员连接点上：点 × 即断开该任务与这位队员的连线。
          return (
            <button
              key={taskId}
              type="button"
              className={styles.lineCancel}
              style={{ left: to.x, top: to.y }}
              onClick={event => {
                event.stopPropagation();
                handleCancelAssignment(taskId);
              }}
              aria-label={`取消 ${task.label} 的分配`}
              data-scene12-line-cancel={taskId}
            >
              <CloseIcon />
            </button>
          );
        })}
      </div>

      {occupiedNotice && (
        <div className={styles.occupiedBar} role="alert" data-scene12-occupied>
          <span>{scene12OccupiedNotice(occupiedNotice[2])}</span>
          <button
            type="button"
            className={styles.occupiedClose}
            onClick={() => dispatch({ type: 'CLEAR_NOTICE' })}
            aria-label="关闭提示"
          >
            <CloseIcon />
          </button>
        </div>
      )}

      <footer className={styles.footer}>
        <p className={styles.progressChip} data-scene12-progress>{SCENE12_DISPLAY.assignedTemplate(placed)}</p>
        <p className={styles.tip}>
          <img className={styles.tipIcon} src={hintLightbulb} alt="" />
          <span>{SCENE12_DISPLAY.tip}</span>
        </p>
        <button type="button" className={styles.nextButton} onClick={handleSubmit} data-scene12-submit>
          <span>{SCENE12_DISPLAY.submit}</span>
          <ArrowIcon />
        </button>
      </footer>

      {selectedTaskId && !drag && (
        <p role="status" className={styles.pickHint} data-scene12-pick-hint>已选中该任务，点击右侧队员卡完成连线；再点一次任务卡可取消。</p>
      )}
    </section>,
  );
}
