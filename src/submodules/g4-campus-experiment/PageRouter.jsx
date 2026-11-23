/**
 * g4-campus-experiment 页面路由：按 currentPageId 渲染 14 个逻辑页。
 *
 * 场景由 Component 的 AssessmentPageFrame 提供提交上下文、错误托盘与计时器。
 * 提交触发点在各场景内置的离场按钮：点击后调用 campus.submitAndAdvance()。
 */

import React, { Suspense, lazy, useCallback, useRef, useState } from 'react';
import CampusCoverScene from './scenes/scene02/CampusCoverScene';
import scene02Styles from './scenes/scene02/Scene02.module.css';
import { BACKGROUND } from './scenes/scene02/scene02Assets';
import Scene1 from './scenes/scene01/Scene1';
import Scene02 from './scenes/scene02/Scene02';
import Scene3 from './scenes/scene03/Scene3';
import Scene4 from './scenes/scene04/Scene4';
import Scene6 from './scenes/scene06/Scene6';
import Scene12 from './scenes/scene12/Scene12';
import { useCampusContext } from './context/G4CampusContext';
// 3D 地图与尾声保持惰性加载：封面与轻量场景不下载对应 chunk。
const Scene5 = lazy(() => import('./scenes/scene05/Scene5'));
const Scene7 = lazy(() => import('./scenes/scene07/Scene7'));
const Scene8 = lazy(() => import('./scenes/scene08/Scene8'));
const Scene9 = lazy(() => import('./scenes/scene09/Scene9'));
const Scene10 = lazy(() => import('./scenes/scene10/Scene10'));
const Scene11 = lazy(() => import('./scenes/scene11/Scene11'));
const Scene14 = lazy(() => import('./scenes/scene14/Scene14'));

const loadingFallback = <div className={scene02Styles.sceneLoading}>正在准备校园寻踪场景…</div>;

/**
 * 场景页通用回调：答案写入当前页草稿，操作入 operations（裸 targetElement，
 * 提交层自动补 `P<pageNumber>_` 前缀）。
 */
function useSceneCallbacks(onAnswerPatch) {
  const campus = useCampusContext();
  const onAnswerChange = useCallback(
    patch => {
      campus.setAnswer(patch);
      onAnswerPatch?.(patch, campus);
    },
    [campus, onAnswerPatch],
  );
  return {
    onNext: campus.submitAndAdvance,
    onAnswerChange,
    onOperation: campus.logOperation,
  };
}

/** 逻辑页 1：任务封面（cover → prologue → 点击「和队友会合」提交本页并进入场景1）。 */
function CoverPage() {
  const campus = useCampusContext();
  const [view, setView] = useState('cover');
  const titleRef = useRef(null);

  const handleStart = useCallback(() => {
    setView('prologue');
  }, []);

  const handleMeetTeam = useCallback(async () => {
    // 正式测评保持外框（不请求全屏）；提交失败时停留在序幕等待重试。
    await campus.submitAndAdvance();
  }, [campus]);

  return (
    <div className={scene02Styles.scene} data-view={view}>
      <div key={view} className={scene02Styles.backdrop} style={{ backgroundImage: `url(${BACKGROUND})` }} />
      <div key={`transition-${view}`} className={`${scene02Styles.sceneTransition} ${scene02Styles[`transition_${view}`]}`} aria-hidden="true" />
      <div className={scene02Styles.stage}>
        <CampusCoverScene titleRef={titleRef} prologue={view === 'prologue'} onStart={handleStart} onMeetTeam={handleMeetTeam} />
      </div>
    </div>
  );
}

/** 逻辑页 2：场景1（校门口三人会合）。选中回应同时记录 scene1ResponseId 供场景2 首句匹配。 */
function Scene01Page() {
  const campus = useCampusContext();
  const handleAnswerPatch = useCallback(
    patch => {
      if (patch && typeof patch.captain_action === 'string') {
        campus.setScene1ResponseId(patch.captain_action);
      }
    },
    [campus],
  );
  const sceneProps = useSceneCallbacks(handleAnswerPatch);
  return <Scene1 {...sceneProps} />;
}

/** 逻辑页 3：场景2（两张资料卡）。直接从对白视图启动，首句承接场景1 选中的回应。 */
function Scene02Page() {
  const campus = useCampusContext();
  const sceneProps = useSceneCallbacks();
  return <Scene02 {...sceneProps} scene1ResponseId={campus.scene1ResponseId} />;
}

function Scene03Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene3 {...sceneProps} />;
}

function Scene04Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene4 {...sceneProps} />;
}

function Scene05Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene5 {...sceneProps} />
    </Suspense>
  );
}

function Scene06Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene6 {...sceneProps} />;
}

function Scene07Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene7 {...sceneProps} />
    </Suspense>
  );
}

function Scene08Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene8 {...sceneProps} />
    </Suspense>
  );
}

function Scene09Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene9 {...sceneProps} />
    </Suspense>
  );
}

function Scene10Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene10 {...sceneProps} />
    </Suspense>
  );
}

function Scene11Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene11 {...sceneProps} />
    </Suspense>
  );
}

function Scene12Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene12 {...sceneProps} />;
}

/**
 * 逻辑页 14：尾声。closing 对白点击「完成任务」触发本页提交；提交成功后
 * submitAndAdvance 调用 flowContext.onComplete()；无 Flow 上下文时场景进入
 * 完成卡。
 */
function Scene14EndingPage() {
  const campus = useCampusContext();
  const handleNext = useCallback(async () => {
    const result = await campus.submitAndAdvance();
    return result !== false;
  }, [campus]);
  return (
    <Suspense fallback={loadingFallback}>
      <Scene14 onNext={handleNext} />
    </Suspense>
  );
}

export function PageRouter() {
  const { currentPageId } = useCampusContext();

  switch (currentPageId) {
    case 'cover':
      return <CoverPage />;
    case 'scene-01':
      return <Scene01Page />;
    case 'scene-02':
      return <Scene02Page />;
    case 'scene-03':
      return <Scene03Page />;
    case 'scene-04':
      return <Scene04Page />;
    case 'scene-05':
      return <Scene05Page />;
    case 'scene-06':
      return <Scene06Page />;
    case 'scene-07':
      return <Scene07Page />;
    case 'scene-08':
      return <Scene08Page />;
    case 'scene-09':
      return <Scene09Page />;
    case 'scene-10':
      return <Scene10Page />;
    case 'scene-11':
      return <Scene11Page />;
    case 'scene-12':
      return <Scene12Page />;
    case 'scene-14-ending':
      return <Scene14EndingPage />;
    default:
      console.warn('[g4-campus-experiment] 未知 pageId:', currentPageId, '，回退到任务封面');
      return <CoverPage />;
  }
}

export default PageRouter;
