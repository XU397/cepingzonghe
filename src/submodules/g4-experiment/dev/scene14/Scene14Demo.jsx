import { useEffect, useReducer, useRef } from 'react';
import { AssessmentPageFrame } from '../../../../shared/ui/PageFrame';
import frameStyles from '../../styles/Frame.module.css';
import StoryDialogue from '../narrative/StoryDialogue';
import endingVideo from '../assets-web/ending/ending-open-letter.mp4';
import endingPoster from '../assets-web/ending/ending-poster.webp';
import endingReadingBg from '../assets-web/ending/ending-reading-bg.webp';
import styles from './Scene14Demo.module.css';
import {
  SCENE14_CLOSING_DIALOGUE,
  SCENE14_DISCOVERY_DIALOGUE,
  SCENE14_DISPLAY,
  SCENE14_LETTER,
} from './scene14Content';
import {
  loadScene14Progress,
  persistScene14Progress,
  scene14Reducer,
  SCENE14_STORAGE_KEY,
} from './scene14State';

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

// prefers-reduced-motion：按项目既有方式直接进入静态阅读，不再播放动画。
function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// 正式子模块嵌入模式（g4-campus-experiment 尾声逻辑页）：
// - embedded=true 时不渲染内部 AssessmentPageFrame；
// - 收束对白点击「完成任务」时调用 onNext()（触发最后一页提交；返回 false 停留），
//   提交成功后由外层调用 flowContext.onComplete()，无 Flow 时进入完成卡；
// - hideRestart=true 时完成卡隐藏「重新体验」按钮。
export default function Scene14Demo({ onRestart, onNext, hideRestart = false, embedded = false }) {
  const [state, dispatch] = useReducer(scene14Reducer, null, () => loadScene14Progress(localStorage));
  const { view, dialogueIndex, discoveryReady, closingIndex, notice } = state;
  const titleRef = useRef(null);
  const videoRef = useRef(null);
  const readingBgRef = useRef(null);

  useEffect(() => {
    try {
      persistScene14Progress(window.localStorage, state);
    } catch {
      dispatch({ type: 'STORAGE_FAILURE' });
    }
  }, [state]);

  useEffect(() => {
    if (view !== 'playing') titleRef.current?.focus({ preventScroll: true });
  }, [view]);

  // 进入播放前预加载阅读背景（视频末帧），切换时避免闪黑/闪白。
  useEffect(() => {
    if (view !== 'playing') return undefined;
    const img = new Image();
    img.src = endingReadingBg;
    readingBgRef.current = img;
    return undefined;
  }, [view]);

  // 播放态：自动开始一次无声播放；play() 失败时回退到直接阅读。
  useEffect(() => {
    if (view !== 'playing') return undefined;
    const video = videoRef.current;
    if (!video) return undefined;
    let cancelled = false;
    video.currentTime = 0;
    const attempt = video.play();
    if (attempt) {
      attempt.catch(() => {
        if (!cancelled) dispatch({ type: 'PLAY_FAILED' });
      });
    }
    return () => {
      cancelled = true;
    };
  }, [view]);

  function handleOpen() {
    if (!discoveryReady) return;
    if (prefersReducedMotion()) {
      dispatch({ type: 'SKIP_PLAY' });
      return;
    }
    dispatch({ type: 'OPEN_VIDEO' });
  }

  function handleRestart() {
    try {
      window.localStorage.removeItem(SCENE14_STORAGE_KEY);
    } catch {
      // 清理失败不阻碍重开；下一次写入仍会失败并提示。
    }
    onRestart();
  }

  const handleClosingNext = async () => {
    if (view !== 'closing') return;
    const isLastLine = closingIndex >= SCENE14_CLOSING_DIALOGUE.length - 1;
    if (isLastLine && typeof onNext === 'function') {
      const result = await onNext();
      if (result === false) return;
    }
    dispatch({ type: 'ADVANCE_CLOSING' });
  };

  const chrome = body => {
    const sceneNode = (
      <div className={styles.scene}>
        {body}
      </div>
    );

    if (embedded) {
      return sceneNode;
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
        pageId="g4-campus-scene14-demo"
      >
        {sceneNode}
      </AssessmentPageFrame>
    );
  };

  const themeBar = (
    <header className={styles.themeBar}>
      <div className={styles.themeTitle}><SchoolIcon /><span>{SCENE14_DISPLAY.productTitle}</span></div>
      <span className={styles.themeDivider} aria-hidden="true" />
      <div className={styles.themeLocation}><PinIcon /><span>{SCENE14_DISPLAY.location}</span></div>
    </header>
  );

  // A. 发现铁盒：首帧背景不动，固定抵达对白完成后才由玩家主动打开。
  if (view === 'discovery') {
    return chrome(
      <div className={styles.stage} style={{ backgroundImage: `url(${endingPoster})` }} data-scene14-phase="discovery">
        <div className={styles.stageShade} aria-hidden="true" />
        {themeBar}
        <section className={styles.discoveryCard} aria-labelledby="scene14-title">
          <div className={styles.headingInline}>
            <span className={styles.stageBadge}>{SCENE14_DISPLAY.stageLabel}</span>
            <h1 id="scene14-title" className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE14_DISPLAY.title}</h1>
          </div>
          <p className={styles.story}>{SCENE14_DISPLAY.story}</p>
          <StoryDialogue
            line={SCENE14_DISCOVERY_DIALOGUE[dialogueIndex]}
            index={dialogueIndex}
            total={SCENE14_DISCOVERY_DIALOGUE.length}
            onNext={() => dispatch({ type: 'ADVANCE_DISCOVERY' })}
            testId="scene14"
            lastLabel="找到旧铁盒"
            className={styles.discoveryDialogue}
          />
          {discoveryReady && (
            <button type="button" className={styles.primaryButton} onClick={handleOpen} data-scene14-open>
              <span>{SCENE14_DISPLAY.openButton}</span>
              <ArrowIcon />
            </button>
          )}
        </section>
      </div>,
    );
  }

  // B. 播放发现来信的动画：同一场景容器内无声播放一次，事件驱动切换；防重复点击由状态机保证。
  if (view === 'playing') {
    return chrome(
      <div className={styles.stage} style={{ backgroundImage: `url(${endingPoster})` }} data-scene14-phase="playing">
        {themeBar}
        <div className={styles.videoWrap} data-scene14-video-wrap>
          <video
            ref={videoRef}
            className={styles.video}
            src={endingVideo}
            poster={endingPoster}
            muted
            playsInline
            preload="auto"
            onEnded={() => dispatch({ type: 'PLAY_ENDED' })}
            onError={() => dispatch({ type: 'PLAY_FAILED' })}
            data-scene14-video
          />
        </div>
        <div className={styles.playingFooter}>
          <button type="button" className={styles.skipButton} onClick={() => dispatch({ type: 'SKIP_PLAY' })} data-scene14-skip>
            {SCENE14_DISPLAY.skipButton}
          </button>
        </div>
      </div>,
    );
  }

  // C. 共同阅读与固定收束：信件完整保留，读完后由伙伴回应，再进入完成卡。
  if (view === 'reading' || view === 'closing' || view === 'done') {
    return chrome(
      <div className={styles.stage} style={{ backgroundImage: `url(${endingReadingBg})` }} data-scene14-phase={view}>
        <div className={styles.stageShadeSoft} aria-hidden="true" />
        {themeBar}
        <section className={styles.readingHead} aria-labelledby="scene14-title">
          <div className={styles.headingInline}>
            <span className={styles.stageBadge}>{SCENE14_DISPLAY.stageLabel}</span>
            <h1 id="scene14-title" className={styles.title} tabIndex={-1} ref={titleRef}>{SCENE14_DISPLAY.title}</h1>
          </div>
        </section>

        <section className={styles.letterCard} aria-label={SCENE14_DISPLAY.letterTitle} data-scene14-letter>
          <h2 className={styles.letterTitle}>{SCENE14_DISPLAY.letterTitle}</h2>
          <p className={styles.letterSalutation}>{SCENE14_LETTER.salutation}</p>
          {SCENE14_LETTER.paragraphs.map(paragraph => (
            <p key={paragraph.id} className={styles.letterParagraph}>
              {paragraph.parts.map((part, index) => (
                part.bold
                  ? <strong key={index} className={styles.letterEmphasis}>{part.text}</strong>
                  : <span key={index}>{part.text}</span>
              ))}
            </p>
          ))}
          <p className={styles.letterClosing}>{SCENE14_LETTER.closing}</p>
        </section>

        {view === 'closing' && (
          <div className={styles.closingPanel}>
            <StoryDialogue
              line={SCENE14_CLOSING_DIALOGUE[closingIndex]}
              index={closingIndex}
              total={SCENE14_CLOSING_DIALOGUE.length}
              onNext={handleClosingNext}
              testId="scene14-closing"
              lastLabel={SCENE14_DISPLAY.completeButton}
            />
          </div>
        )}

        <div className={styles.readingFooter}>
          {(notice === 'storageUnavailable' || notice === 'videoUnavailable') && (
            <p role="alert" className={styles.notice} data-scene14-notice>
              {notice === 'videoUnavailable' ? SCENE14_DISPLAY.videoUnavailableNotice : SCENE14_DISPLAY.storageUnavailable}
            </p>
          )}
          {view === 'reading' && (
            <button type="button" className={styles.primaryButton} onClick={() => dispatch({ type: 'FINISH_READING' })} data-scene14-read>
              <span>{SCENE14_DISPLAY.readButton}</span>
              <ArrowIcon />
            </button>
          )}
        </div>

        {view === 'done' && (
          <section className={styles.doneWrap} aria-labelledby="scene14-done-title" data-scene14-done>
            <div className={styles.doneCard}>
              <span className={styles.doneMark} aria-hidden="true">✓</span>
              <h2 id="scene14-done-title" className={styles.doneTitle} tabIndex={-1} ref={el => { titleRef.current = el; }}>
                {SCENE14_DISPLAY.completeTitle}
              </h2>
              <p className={styles.doneNote}>{SCENE14_DISPLAY.completeNote}</p>
              {!hideRestart && (
                <button type="button" className={styles.restartButton} onClick={handleRestart} data-scene14-restart>
                  {SCENE14_DISPLAY.restart}
                </button>
              )}
            </div>
          </section>
        )}
      </div>,
    );
  }

  return chrome(null);
}
