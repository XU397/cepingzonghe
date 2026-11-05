import { useEffect, useMemo, useReducer, useRef } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import CampusMap3DCanvas from '../campus/CampusMap3DCanvas';
import StoryDialogue from '../narrative/StoryDialogue';
import { BACKGROUND } from '../scene02/scene02Assets';
import styles from './Scene8Demo.module.css';
import { SCENE8_DIALOGUE, SCENE8_DISPLAY, SCENE8_HANDOFF, SCENE8_REVIEW } from './scene08Content';
import { SCENE8_ROWS, SCENE8_ROUTE_EDGES } from './scene08Data';
import {
  SCENE8_ZOOM_STEP,
  loadScene8Progress,
  persistScene8Progress,
  scene08Reducer,
} from './scene08State';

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

function RotateLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 12a8 8 0 1 0 2.34-5.66M4 3v4h4" />
    </svg>
  );
}

function RotateRightIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 12a8 8 0 1 0-2.34 5.66M20 3v4h-4" />
    </svg>
  );
}

function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 12a8 8 0 1 0-2.34 5.66M20 3v4h-4" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14" />
    </svg>
  );
}

// 正式子模块嵌入模式（g4-campus-experiment 场景8 逻辑页）：embedded=true 时不渲染
// 内部 AssessmentPageFrame；onAnswerChange 上报 Q8 文本；onNext 返回 false 时停留。
export default function Scene8Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene08Reducer, null, () => loadScene8Progress(localStorage));
  const { view, dialogueIndex, reviewIndex, viewRouteId, reason, rotation, elevation, zoom, notice } = state;
  const titleRef = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    try {
      persistScene8Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    if (view === 'response' || view === 'handoff') contentRef.current?.focus({ preventScroll: true });
    else titleRef.current?.focus({ preventScroll: true });
  }, [view]);

  // 查看高亮只由表格行驱动：当前查看路线点亮自身经过的道路段，未选择时保持中性全图。
  const traversal = useMemo(() => ({
    currentId: 'gate',
    path: ['gate'],
    edgeKeys: viewRouteId ? SCENE8_ROUTE_EDGES[viewRouteId] : [],
  }), [viewRouteId]);

  function handleReasonChange(value) {
    onAnswerChange?.({ discussion_reply: value });
    onOperation?.({
      targetElement: 'scene8_discussion_reply',
      eventType: 'input_change',
      value,
    });
    dispatch({ type: 'SET_REASON', value });
  }

  async function handleNext() {
    try {
      persistScene8Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const viewingRow = SCENE8_ROWS.find(row => row.id === viewRouteId) ?? null;
  const currentLine = view === 'dialogue' ? SCENE8_DIALOGUE[dialogueIndex] : view === 'review' ? SCENE8_REVIEW[reviewIndex] : null;

  const sceneContent = (
      <div className={styles.scene} data-scene8-phase={view}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE8_DISPLAY.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE8_DISPLAY.location}</span></div>
          </header>

          <div className={styles.headRow}>
            <div className={styles.headingInline}>
              <span className={styles.sceneBadge}>{SCENE8_DISPLAY.sceneLabel}</span>
              <h1 className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE8_DISPLAY.title}</h1>
            </div>
            <p className={styles.intro}>{SCENE8_DISPLAY.intro}</p>
          </div>

          <div className={styles.content}>
            <section className={styles.leftCol} aria-label="路线对照与校园地图">
              <div className={styles.tableCard}>
                <table className={styles.routeTable} data-scene8-table>
                  <thead>
                    <tr>{SCENE8_DISPLAY.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr>
                  </thead>
                  <tbody>
                    {SCENE8_ROWS.map(row => {
                      const isViewing = viewRouteId === row.id;
                      return (
                        <tr key={row.id} className={`${styles.routeRow} ${isViewing ? styles.routeRowViewing : ''}`} onClick={() => dispatch({ type: 'VIEW_ROUTE', routeId: row.id })} data-scene8-row={row.id} data-scene8-viewing={isViewing ? 'true' : 'false'}>
                          <th scope="row">
                            <button type="button" className={styles.routeNameButton} onClick={() => dispatch({ type: 'VIEW_ROUTE', routeId: row.id })} aria-pressed={isViewing} data-scene8-route-name={row.id}>
                              {row.label}{isViewing && <span className={styles.viewingBadge}>{SCENE8_DISPLAY.viewingBadge}</span>}
                            </button>
                          </th>
                          <td className={styles.pathCell} data-cell="path">{row.pathText}</td>
                          <td data-cell="distance">{row.distance}</td>
                          <td data-cell="time">{row.time}</td>
                          <td className={styles.advantageCell} data-cell="advantage">{row.advantage}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className={styles.mapWrap}>
                <span className={`${styles.mapChip} ${viewingRow ? styles.mapChipViewing : ''}`} data-scene8-map-chip>
                  {viewingRow ? SCENE8_DISPLAY.mapChipViewing(viewingRow.label) : SCENE8_DISPLAY.mapChipNeutral}
                </span>
                <CampusMap3DCanvas
                  traversal={traversal}
                  movement={null}
                  rotationRequest={rotation}
                  elevation={elevation}
                  onElevationChange={nextElevation => dispatch({ type: 'SYNC_ELEVATION', elevation: nextElevation })}
                  onVisit={() => {}}
                  freeNavigation
                  zoomRatio={zoom}
                />
                <div className={styles.mapControls}>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: -1 })} data-scene8-rotate-left><RotateLeftIcon /><span>{SCENE8_DISPLAY.rotateLeft}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_ROTATE', direction: 1 })} data-scene8-rotate-right><RotateRightIcon /><span>{SCENE8_DISPLAY.rotateRight}</span></button>
                  <button type="button" className={styles.mapControl} onClick={() => dispatch({ type: 'CAMERA_RESET' })} data-scene8-reset-view><ResetIcon /><span>{SCENE8_DISPLAY.resetView}</span></button>
                  <span className={styles.zoomGroup}>
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: -SCENE8_ZOOM_STEP })} aria-label={SCENE8_DISPLAY.zoomOut} data-scene8-zoom-out><MinusIcon /></button>
                    <span className={styles.zoomDivider} aria-hidden="true" />
                    <button type="button" className={styles.zoomButton} onClick={() => dispatch({ type: 'CAMERA_ZOOM', delta: SCENE8_ZOOM_STEP })} aria-label={SCENE8_DISPLAY.zoomIn} data-scene8-zoom-in><PlusIcon /></button>
                  </span>
                </div>
              </div>
            </section>

            <section className={styles.sideCol} aria-label="双方想法与我的回应">
              {view === 'dialogue' && <StoryDialogue line={currentLine} index={dialogueIndex} total={SCENE8_DIALOGUE.length} onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })} testId="scene8" lastLabel="开始商量" />}

              {view === 'response' && (
                <section className={styles.responseView} tabIndex={-1} ref={contentRef} data-scene8-response>
                  <div className={styles.dialogueReview} aria-label="双方的原话" data-scene8-dialogue-review>
                    {SCENE8_DIALOGUE.map(line => <p key={line.id} data-scene8-history={line.id}><strong>{line.name}</strong><span>{line.text}</span></p>)}
                  </div>
                  <div className={styles.taskNote} data-scene8-task>
                    <span className={styles.taskLabel}>{SCENE8_DISPLAY.taskLabel}</span>
                    <p className={styles.taskText}>{SCENE8_DISPLAY.taskText}</p>
                  </div>
                  <textarea className={styles.responseInput} value={reason} placeholder={SCENE8_DISPLAY.responsePlaceholder} onChange={event => handleReasonChange(event.target.value)} aria-label={SCENE8_DISPLAY.taskText} data-scene8-reason />
                  <div className={styles.nextRow}>
                    <button type="button" className={styles.primaryButton} onClick={() => dispatch({ type: 'SUBMIT_RESPONSE' })} data-scene8-respond><span>{SCENE8_DISPLAY.respond}</span><ArrowIcon /></button>
                  </div>
                </section>
              )}

              {view === 'review' && <StoryDialogue line={currentLine} index={reviewIndex} total={SCENE8_REVIEW.length} onNext={() => dispatch({ type: 'ADVANCE_REVIEW' })} testId="scene8-review" lastLabel="确认商量结果" />}

              {view === 'handoff' && (
                <section className={styles.handoffCard} tabIndex={-1} ref={contentRef} data-scene8-handoff>
                  <span className={styles.handoffBadge}>{SCENE8_HANDOFF.badge}</span>
                  <h2>{SCENE8_HANDOFF.title}</h2>
                  <p>{SCENE8_HANDOFF.text}</p>
                  <button type="button" className={styles.primaryButton} onClick={handleNext} data-scene8-next><span>{SCENE8_HANDOFF.next}</span><ArrowIcon /></button>
                </section>
              )}

              {notice === 'storageUnavailable' && <p role="alert" className={styles.notice} data-scene8-notice>{SCENE8_DISPLAY.storageUnavailable}</p>}
            </section>
          </div>
        </div>
      </div>
  );

  if (embedded) {
    return sceneContent;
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
      pageId="g4-campus-scene08-demo"
    >
      {sceneContent}
    </AssessmentPageFrame>
  );
}
