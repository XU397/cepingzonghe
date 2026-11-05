import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import CampusMap3DCanvas from '../campus/CampusMap3DCanvas';
import { CAMPUS_VIEW } from '../campus/campusData';
import { edgeKey } from '../campus/campus3dGeometry';
import StoryDialogue from '../narrative/StoryDialogue';
import hintStyles from '../narrative/materialEntryHint.module.css';
import { AVATARS, BACKGROUND } from '../scene02/scene02Assets';
import styles from './Scene7Demo.module.css';
import { SCENE7_DIALOGUE, SCENE7_DISPLAY, SCENE7_HANDOFF, SCENE7_REVIEW, SCENE7_RULES } from './scene07Content';
import {
  SCENE7_FACTS,
  SCENE7_ROUTE_BY_ID,
  SCENE7_ROUTES,
  SCENE7_TUTORIAL_NODES,
  allJudged,
  judgeCount,
  nodeName,
  routePathText,
} from './scene07Data';
import {
  loadScene7Progress,
  persistScene7Progress,
  scene07Reducer,
} from './scene07State';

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

function BookIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 9c-2.6-2-6.4-2.6-11-2v17c4.6-.6 8.4 0 11 2 4.6-.6 8.4 0 11 2V7c-2.6-2-6.4-2.6-11-2Zm0 0v17" />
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

function ArrowIcon() {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true">
      <path d="M2 12h32M24 2l11 10-11 10" />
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

function Avatar({ ownerId }) {
  return (
    <span className={styles.avatar}>
      <img src={AVATARS[ownerId]} alt="" />
    </span>
  );
}

function RouteTable({ filled, judgments, onJudge, readOnly }) {
  return (
    <table className={styles.routeTable} data-scene7-table>
      <thead>
        <tr>
          {SCENE7_DISPLAY.columns.map(column => <th key={column} scope="col">{column}</th>)}
        </tr>
      </thead>
      <tbody>
        {SCENE7_ROUTES.map(route => {
          const facts = SCENE7_FACTS[route.id];
          const isFilled = filled.includes(route.id);
          const judgment = judgments[route.id];
          return (
            <tr key={route.id} className={isFilled ? styles.rowFilled : ''} data-scene7-row={route.id} data-row-filled={isFilled ? 'true' : 'false'}>
              <th scope="row"><span className={styles.routeChip}>{route.label}</span></th>
              {isFilled ? (
                <>
                  <td data-cell="distance">{facts.distance}</td>
                  <td data-cell="time">{facts.time}</td>
                  <td data-cell="checkin">{facts.checkin}</td>
                  <td data-cell="checkpoints">{facts.checkpoints}</td>
                </>
              ) : (
                <td colSpan={4} className={styles.emptyCell}>—</td>
              )}
              <td data-cell="judgment">
                {isFilled ? (
                  readOnly ? (
                    <span
                      className={`${styles.judgmentText} ${judgment === 'fit' ? styles.judgmentFit : styles.judgmentUnfit}`}
                      data-scene7-judgment={route.id}
                    >
                      {judgment === 'fit' ? SCENE7_DISPLAY.fitLabel : SCENE7_DISPLAY.unfitLabel}
                    </span>
                  ) : (
                    <span className={styles.judgmentOptions}>
                      {[['fit', SCENE7_DISPLAY.fitLabel], ['unfit', SCENE7_DISPLAY.unfitLabel]].map(([value, label]) => (
                        <label key={value} className={styles.judgmentOption}>
                          <input
                            type="radio"
                            name={`scene7-judge-${route.id}`}
                            value={value}
                            checked={judgment === value}
                            onChange={() => onJudge(route.id, value)}
                            aria-label={`${route.label} ${label}`}
                          />
                          <span aria-hidden="true" className={styles.radioDot} />
                          {label}
                        </label>
                      ))}
                    </span>
                  )
                ) : (
                  <span className={styles.pending}>{SCENE7_DISPLAY.pendingLabel}</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

// 正式子模块嵌入模式（g4-campus-experiment 场景7 逻辑页）：embedded=true 时不渲染
// 内部 AssessmentPageFrame；onAnswerChange 上报 Q7a 五条路线判断、Q7b 最优路线
// 单选与 Q7c 理由文本；onNext 返回 false 时停留在移交页等待重试。
export default function Scene7Demo({ onNext, onAnswerChange, onOperation, embedded = false }) {
  const [state, dispatch] = useReducer(scene07Reducer, null, () => loadScene7Progress(localStorage));
  const [elevation] = useState(CAMPUS_VIEW.default);
  const titleRef = useRef(null);
  const contentRef = useRef(null);

  const {
    view,
    dialogueIndex,
    reviewIndex,
    tutorialStep,
    tutorialPath,
    filled,
    judgments,
    rulesOpen,
    helpOpen,
    previewRouteId,
    composed,
    mapNotice,
    selectedRouteId,
    reason,
    notice,
  } = state;

  useEffect(() => {
    try {
      persistScene7Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    if (view === 'handoff') contentRef.current?.focus({ preventScroll: true });
    else titleRef.current?.focus({ preventScroll: true });
  }, [view]);

  const traversal = useMemo(() => {
    if (view === 'tutorial') {
      const ids = ['gate', ...tutorialPath];
      const activeEdgeKeys = [];
      for (let index = 0; index < ids.length - 1; index += 1) {
        activeEdgeKeys.push(edgeKey(ids[index], ids[index + 1]));
      }
      return {
        currentId: tutorialPath.length ? tutorialPath[tutorialPath.length - 1] : 'gate',
        path: ids,
        edgeKeys: activeEdgeKeys,
      };
    }

    // 与小样规则一致：只有当前所在地点的相邻建筑可继续选（黄色高亮）。
    const currentId = composed.length ? composed[composed.length - 1] : 'gate';
    const ids = ['gate', ...composed];
    const activeEdgeKeys = [];
    if (composed.length) {
      for (let index = 0; index < ids.length - 1; index += 1) {
        activeEdgeKeys.push(edgeKey(ids[index], ids[index + 1]));
      }
    } else if (previewRouteId && SCENE7_ROUTE_BY_ID[previewRouteId]) {
      const nodes = SCENE7_ROUTE_BY_ID[previewRouteId].nodes;
      for (let index = 0; index < nodes.length - 1; index += 1) {
        activeEdgeKeys.push(edgeKey(nodes[index], nodes[index + 1]));
      }
    }
    return { currentId, path: ids, edgeKeys: activeEdgeKeys };
  }, [view, tutorialPath, composed, previewRouteId]);

  function handleJudge(routeId, value) {
    onAnswerChange?.({ route_judgments: { ...judgments, [routeId]: value } });
    onOperation?.({
      targetElement: `scene7_judge_${routeId}`,
      eventType: 'radio_select',
      value,
    });
    dispatch({ type: 'JUDGE', routeId, value });
  }

  function handleSelectRoute(routeId) {
    onAnswerChange?.({ best_route: routeId });
    onOperation?.({
      targetElement: 'scene7_best_route',
      eventType: 'radio_select',
      value: routeId,
    });
    dispatch({ type: 'SELECT_ROUTE', routeId });
  }

  function handleReasonChange(value) {
    onAnswerChange?.({ best_route_reason: value });
    onOperation?.({
      targetElement: 'scene7_best_route_reason',
      eventType: 'input_change',
      value,
    });
    dispatch({ type: 'SET_REASON', value });
  }

  async function handleNext() {
    try {
      persistScene7Progress(window.localStorage, state);
      const result = await onNext();
      if (result === false) return;
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }

  const judged = judgeCount(state);
  const completed = allJudged(state);
  const isDialogue = view === 'dialogue';
  const isTutorial = view === 'tutorial';
  const isJudge = view === 'judge';
  const isChoice = view === 'choice';
  const isReview = view === 'review';
  const isHandoff = view === 'handoff';
  const chosen = selectedRouteId ? SCENE7_ROUTE_BY_ID[selectedRouteId] : null;
  const currentLine = isDialogue ? SCENE7_DIALOGUE[dialogueIndex] : isReview ? SCENE7_REVIEW[reviewIndex] : null;
  const title = isTutorial
    ? SCENE7_DISPLAY.tutorialTitle
    : isChoice
      ? SCENE7_DISPLAY.choiceTitle
      : isReview
        ? SCENE7_DISPLAY.reviewTitle
        : SCENE7_DISPLAY.judgeTitle;
  const tutorialTargetId = isTutorial && tutorialStep < SCENE7_TUTORIAL_NODES.length
    ? SCENE7_TUTORIAL_NODES[tutorialStep]
    : null;
  const tutorialContent = SCENE7_DISPLAY.tutorialSteps[tutorialStep];
  const previewRoute = isJudge && previewRouteId ? SCENE7_ROUTE_BY_ID[previewRouteId] : null;
  const activePath = isTutorial
    ? ['gate', ...tutorialPath]
    : previewRoute
      ? previewRoute.nodes
      : ['gate', ...composed];
  const activePathText = activePath.map(nodeName).join(' → ');
  const routeStatusHint = isTutorial
    ? SCENE7_DISPLAY.tutorialBadge
    : mapNotice === 'notInRoutes'
      ? SCENE7_DISPLAY.routeStatusInvalid
      : previewRoute
        ? SCENE7_DISPLAY.routeStatusComplete
        : composed.length
          ? SCENE7_DISPLAY.routeStatusContinue
          : SCENE7_DISPLAY.routeStatusInitial;

  const sceneContent = (
      <div className={styles.scene} data-scene7-phase={view}>
        <div className={styles.stage} style={{ backgroundImage: `url(${BACKGROUND})` }}>
          <header className={styles.themeBar}>
            <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE7_DISPLAY.productTitle}</span></div>
            <span className={styles.themeDivider} aria-hidden="true" />
            <div className={styles.themeLocation}><PinIcon /><span>{SCENE7_DISPLAY.location}</span></div>
          </header>

          <div className={styles.content}>
            <section className={`${styles.sideCol} ${isChoice ? styles.sideColRelative : ''}`} aria-label="路线任务与我的回应" data-scene7-view={view}>
              <div className={styles.headingInline}>
                <span className={styles.sceneBadge}>{SCENE7_DISPLAY.sceneLabel}</span>
                <h1 className={styles.title} tabIndex={-1} ref={titleRef}>{title}</h1>
              </div>

              {(isDialogue || isReview) && <p className={styles.intro}>{SCENE7_DISPLAY.intro}</p>}

              {isDialogue && (
                <StoryDialogue line={currentLine} index={dialogueIndex} total={SCENE7_DIALOGUE.length} onNext={() => dispatch({ type: 'ADVANCE_DIALOGUE' })} testId="scene7" lastLabel="先熟悉地图操作" />
              )}

              {isTutorial && (
                <>
                  <p className={styles.intro}>{SCENE7_DISPLAY.intro}</p>
                  <section className={styles.tutorialCard} aria-label="地图操作教学" data-scene7-tutorial data-step={tutorialStep}>
                    <header className={styles.tutorialHead}>
                      <span className={styles.tutorialBadge}>{SCENE7_DISPLAY.tutorialBadge}</span>
                      <button type="button" className={styles.tutorialSkip} onClick={() => dispatch({ type: 'SKIP_TUTORIAL' })} data-scene7-tutorial-skip>{SCENE7_DISPLAY.tutorialSkip}</button>
                    </header>
                    <ol className={styles.tutorialProgress} aria-label={`教学进度 ${Math.min(tutorialStep + 1, 3)}/3`}>
                      {SCENE7_DISPLAY.tutorialSteps.map((step, index) => (
                        <li key={step.title} className={index <= tutorialStep ? styles.tutorialProgressActive : ''} aria-current={index === tutorialStep ? 'step' : undefined}>{index + 1}</li>
                      ))}
                    </ol>
                    <div className={styles.tutorialCopy} aria-live="polite" data-scene7-tutorial-step={tutorialStep}>
                      <h2>{tutorialContent.title}</h2>
                      <p>{tutorialContent.text}</p>
                    </div>
                    {tutorialStep === SCENE7_TUTORIAL_NODES.length && (
                      <>
                        <p className={styles.tutorialPath}>{activePathText}</p>
                        <p className={styles.tutorialResetNote}>{SCENE7_DISPLAY.tutorialResetNote}</p>
                        <div className={styles.tutorialButtons}>
                          <button type="button" className={styles.backButton} onClick={() => dispatch({ type: 'RESET_TUTORIAL' })} data-scene7-tutorial-restart>{SCENE7_DISPLAY.tutorialRestart}</button>
                          <button type="button" className={styles.primaryButton} onClick={() => dispatch({ type: 'FINISH_TUTORIAL' })} data-scene7-tutorial-start>
                            <span>{SCENE7_DISPLAY.tutorialStart}</span><ArrowIcon />
                          </button>
                        </div>
                      </>
                    )}
                  </section>
                </>
              )}

              {isJudge && (
                <>
                  <p className={styles.intro}>{SCENE7_DISPLAY.intro}</p>
                  <p className={styles.taskNote} data-scene7-task-note>{SCENE7_DISPLAY.taskNote}</p>
                  <button type="button" className={styles.helpLink} onClick={() => dispatch({ type: 'TOGGLE_HELP' })} aria-expanded={helpOpen} data-scene7-help-toggle>
                    <BookIcon /><span>{SCENE7_DISPLAY.helpButton}</span>
                  </button>
                  <div className={styles.speakerCard}>
                    <Avatar ownerId="xiaoli" />
                    <p className={styles.speakerHeading}>{SCENE7_DISPLAY.routeListHeading}</p>
                  </div>

                  {/* 路线为展示列表：不可点击预览，地图完全由学生在地图上点击；已记录的路线在此高亮。 */}
                  <div className={styles.routeList} data-scene7-route-list>
                    {SCENE7_ROUTES.map(route => {
                      const isFilled = filled.includes(route.id);
                      return (
                        <div
                          key={route.id}
                          className={`${styles.routeRow} ${isFilled ? styles.routeRowFilled : ''}`}
                          data-scene7-route={route.id}
                          data-route-filled={isFilled ? 'true' : 'false'}
                          aria-current={isFilled ? 'true' : undefined}
                        >
                          <span className={styles.routeChip}>{route.label}</span>
                          <span className={styles.routePath}>{routePathText(route)}</span>
                        </div>
                      );
                    })}
                  </div>

                  {!completed && <p className={styles.judgeChip} data-scene7-judged-count>{SCENE7_DISPLAY.judgeCount(judged)}</p>}
                  {completed && (
                    <button type="button" className={styles.allJudgedCta} onClick={() => dispatch({ type: 'ENTER_CHOICE' })} data-scene7-all-judged-cta>
                      <span>{SCENE7_DISPLAY.allJudgedCta}</span>
                      <ArrowIcon />
                    </button>
                  )}
                  <button type="button" className={`${styles.rulesButton} ${hintStyles.materialEntryHint} ${rulesOpen ? styles.rulesButtonOpen : ''}`} onClick={() => dispatch({ type: 'TOGGLE_RULES' })} aria-expanded={rulesOpen} data-scene7-rules-toggle>
                    <BookIcon /><span>{SCENE7_DISPLAY.rulesButton}</span>
                  </button>
                </>
              )}

              {isChoice && (
                <>
                  <div className={styles.speakerCard} data-scene7-choice-prompt>
                    <Avatar ownerId="captain" />
                    <p className={styles.speakerHeading}>{SCENE7_DISPLAY.choiceHeading}</p>
                  </div>
                  <div className={styles.choiceOptions} role="radiogroup" aria-label={SCENE7_DISPLAY.choiceHeading} data-scene7-choice-form>
                    {SCENE7_ROUTES.map(route => (
                      <label key={route.id} className={`${styles.choiceOption} ${selectedRouteId === route.id ? styles.choiceSelected : ''}`}>
                        <input type="radio" name="scene7-best-route" value={route.id} checked={selectedRouteId === route.id} onChange={() => handleSelectRoute(route.id)} aria-label={route.label} />
                        <span className={styles.radioRing} aria-hidden="true" />
                        <span>{route.label}</span>
                      </label>
                    ))}
                  </div>
                  <p className={styles.chosenLine}><strong>{SCENE7_DISPLAY.chosenLabel}</strong><span data-scene7-chosen>{chosen ? routePathText(chosen) : '—'}</span></p>
                  <p className={styles.reasonHeading}>{SCENE7_DISPLAY.reasonHeading}</p>
                  <textarea className={styles.reasonInput} value={reason} placeholder={SCENE7_DISPLAY.reasonPlaceholder} onChange={event => handleReasonChange(event.target.value)} aria-label={SCENE7_DISPLAY.reasonHeading} data-scene7-reason />
                  <button type="button" className={`${styles.rulesButton} ${hintStyles.materialEntryHint} ${styles.choiceRulesButton} ${rulesOpen ? styles.rulesButtonOpen : ''}`} onClick={() => dispatch({ type: 'TOGGLE_RULES' })} aria-expanded={rulesOpen} data-scene7-rules-toggle>
                    <BookIcon /><span>{SCENE7_DISPLAY.rulesButton}</span>
                  </button>
                  <div className={styles.choiceButtons}>
                    <button type="button" className={styles.primaryButton} onClick={() => dispatch({ type: 'SUBMIT_CHOICE' })} data-scene7-submit>
                      <span>{SCENE7_DISPLAY.submitChoice}</span><ArrowIcon />
                    </button>
                  </div>
                </>
              )}

              {isReview && (
                <StoryDialogue line={currentLine} index={reviewIndex} total={SCENE7_REVIEW.length} onNext={() => dispatch({ type: 'ADVANCE_REVIEW' })} testId="scene7-review" lastLabel="确认路线核对结果" />
              )}

              {isHandoff && (
                <section className={styles.handoffCard} tabIndex={-1} ref={contentRef} data-scene7-handoff>
                  <span className={styles.handoffBadge}>{SCENE7_HANDOFF.badge}</span>
                  <h2>{SCENE7_HANDOFF.title}</h2>
                  <p>{SCENE7_HANDOFF.text}</p>
                  <button type="button" className={styles.primaryButton} onClick={handleNext} data-scene7-next>
                    <span>{SCENE7_HANDOFF.next}</span><ArrowIcon />
                  </button>
                </section>
              )}

              {(isJudge || isChoice) && rulesOpen && (
                <section className={styles.rulesPanel} aria-label={SCENE7_DISPLAY.rulesTitle} data-scene7-rules-panel>
                  <header className={styles.rulesHead}>
                    <BookIcon /><strong>{SCENE7_DISPLAY.rulesTitle}</strong>
                    <button type="button" className={styles.rulesClose} onClick={() => dispatch({ type: 'TOGGLE_RULES' })} aria-label="关闭寻信规则" data-scene7-rules-close><CloseIcon /></button>
                  </header>
                  <ol className={styles.rulesList}>
                    {SCENE7_RULES.map((rule, index) => <li key={rule}><span className={styles.ruleIndex}>{index + 1}</span><span>{rule}</span></li>)}
                  </ol>
                  {isJudge && <p className={styles.judgeChip} data-scene7-judged-count>{SCENE7_DISPLAY.judgeCount(judged)}</p>}
                </section>
              )}

              {isJudge && helpOpen && (
                <section className={`${styles.rulesPanel} ${styles.helpPanel}`} aria-label={SCENE7_DISPLAY.helpTitle} data-scene7-help-panel>
                  <header className={styles.rulesHead}>
                    <BookIcon /><strong>{SCENE7_DISPLAY.helpTitle}</strong>
                    <button type="button" className={styles.rulesClose} onClick={() => dispatch({ type: 'TOGGLE_HELP' })} aria-label="关闭地图操作提示" data-scene7-help-close><CloseIcon /></button>
                  </header>
                  <ol className={styles.rulesList}>
                    {SCENE7_DISPLAY.helpSteps.map((step, index) => <li key={step}><span className={styles.ruleIndex}>{index + 1}</span><span>{step}</span></li>)}
                  </ol>
                </section>
              )}

              {notice === 'storageUnavailable' && <p role="alert" className={styles.notice} data-scene7-notice>{SCENE7_DISPLAY.storageUnavailable}</p>}
            </section>

            <section className={styles.mapCard} aria-label="校园地图与路线数据">
              <div className={styles.mapWrap}>
                {!isJudge && <span className={styles.mapChip}>{isTutorial ? SCENE7_DISPLAY.tutorialBadge : SCENE7_DISPLAY.mapChip}</span>}
                <CampusMap3DCanvas
                  traversal={traversal}
                  movement={null}
                  rotationRequest={{ direction: 0, key: 0 }}
                  elevation={elevation}
                  onVisit={isJudge
                    ? nodeId => dispatch({ type: 'MAP_CLICK', nodeId })
                    : isTutorial
                      ? nodeId => dispatch({ type: 'TUTORIAL_CLICK', nodeId })
                      : () => {}}
                  zoomRatio={1.32}
                  allowedNodeIds={isTutorial ? (tutorialTargetId ? [tutorialTargetId] : []) : isJudge ? undefined : []}
                  highlightedNodeId={tutorialTargetId}
                />
                {isTutorial && tutorialStep === 1 && (
                  <button type="button" className={styles.resetRouteButton} onClick={() => dispatch({ type: 'RESET_TUTORIAL' })} data-scene7-tutorial-reset>
                    <ResetIcon /><span>{SCENE7_DISPLAY.tutorialReset}</span>
                  </button>
                )}
                {(isJudge || isChoice) && (
                  <button type="button" className={styles.resetRouteButton} onClick={() => dispatch({ type: 'RESET_MAP' })} data-scene7-reset>
                    <ResetIcon /><span>重选路线</span>
                  </button>
                )}
              </div>
              {(isTutorial || isJudge) && (
                <div className={`${styles.routeStatus} ${mapNotice ? styles.routeStatusWarning : ''}`} role="status" aria-live="polite" data-scene7-route-status={mapNotice ?? 'normal'}>
                  <div><strong>{isTutorial ? '练习路线' : SCENE7_DISPLAY.routeStatusLabel}</strong><span>{activePathText}</span></div>
                  <p>{routeStatusHint}</p>
                </div>
              )}
              {!isDialogue && <RouteTable filled={filled} judgments={judgments} onJudge={handleJudge} readOnly={!isJudge} />}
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
      pageId="g4-campus-scene07-demo"
    >
      {sceneContent}
    </AssessmentPageFrame>
  );
}
