/**
 * g4-campus-experiment 页面路由：按 currentPageId 渲染 14 个逻辑页。
 *
 * 复用 `src/submodules/g4-experiment/dev/` 已验收的场景组件（embedded 模式）：
 * 各场景不再渲染内部 AssessmentPageFrame，直接渲染舞台根容器，由顶层唯一的
 * AssessmentPageFrame（Component.jsx）提供提交上下文、错误托盘与右上角浮动计时器。
 * 提交触发点在各场景内置的离场按钮：点击后调用 campus.submitAndAdvance()。
 */

import React, { Suspense, lazy, useCallback, useRef, useState } from 'react';
import CampusCoverScene from '../g4-experiment/dev/scene02/CampusCoverScene';
import scene02Styles from '../g4-experiment/dev/scene02/Scene02Demo.module.css';
import { BACKGROUND } from '../g4-experiment/dev/scene02/scene02Assets';
import Scene1Demo from '../g4-experiment/dev/scene01/Scene1Demo';
import Scene02Demo from '../g4-experiment/dev/scene02/Scene02Demo';
import Scene3Demo from '../g4-experiment/dev/scene03/Scene3Demo';
import Scene4Demo from '../g4-experiment/dev/scene04/Scene4Demo';
import Scene6Demo from '../g4-experiment/dev/scene06/Scene6Demo';
import Scene12Demo from '../g4-experiment/dev/scene12/Scene12Demo';
import { useCampusContext } from './context/G4CampusContext';
// 3D 地图与尾声保持惰性加载，与 DEMO 一致：封面与轻量场景不下载对应 chunk。
const Scene5Demo = lazy(() => import('../g4-experiment/dev/scene05/Scene5Demo'));
const Scene7Demo = lazy(() => import('../g4-experiment/dev/scene07/Scene7Demo'));
const Scene8Demo = lazy(() => import('../g4-experiment/dev/scene08/Scene8Demo'));
const Scene9Demo = lazy(() => import('../g4-experiment/dev/scene09/Scene9Demo'));
const Scene10Demo = lazy(() => import('../g4-experiment/dev/scene10/Scene10Demo'));
const Scene11Demo = lazy(() => import('../g4-experiment/dev/scene11/Scene11Demo'));
const Scene14Demo = lazy(() => import('../g4-experiment/dev/scene14/Scene14Demo'));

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
    embedded: true,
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
  return <Scene1Demo {...sceneProps} />;
}

/** 逻辑页 3：场景2（两张资料卡）。直接从对白视图启动，首句承接场景1 选中的回应。 */
function Scene02Page() {
  const campus = useCampusContext();
  const sceneProps = useSceneCallbacks();
  return (
    <Scene02Demo
      {...sceneProps}
      initialView="dialogue"
      scene1ResponseIdProp={campus.scene1ResponseId}
      onNextPage={campus.submitAndAdvance}
    />
  );
}

function Scene03Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene3Demo {...sceneProps} />;
}

function Scene04Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene4Demo {...sceneProps} />;
}

function Scene05Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene5Demo {...sceneProps} />
    </Suspense>
  );
}

function Scene06Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene6Demo {...sceneProps} />;
}

function Scene07Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene7Demo {...sceneProps} />
    </Suspense>
  );
}

function Scene08Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene8Demo {...sceneProps} />
    </Suspense>
  );
}

function Scene09Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene9Demo {...sceneProps} />
    </Suspense>
  );
}

function Scene10Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene10Demo {...sceneProps} />
    </Suspense>
  );
}

function Scene11Page() {
  const sceneProps = useSceneCallbacks();
  return (
    <Suspense fallback={loadingFallback}>
      <Scene11Demo {...sceneProps} />
    </Suspense>
  );
}

function Scene12Page() {
  const sceneProps = useSceneCallbacks();
  return <Scene12Demo {...sceneProps} />;
}

/**
 * 逻辑页 14：尾声。closing 对白点击「完成任务」触发本页提交；提交成功后
 * submitAndAdvance 调用 flowContext.onComplete()；无 Flow 上下文时场景进入
 * 完成卡（hideRestart 隐藏「重新体验」）。
 */
function Scene14EndingPage() {
  const campus = useCampusContext();
  const handleNext = useCallback(async () => {
    const result = await campus.submitAndAdvance();
    return result !== false;
  }, [campus]);
  return (
    <Suspense fallback={loadingFallback}>
      <Scene14Demo embedded hideRestart onNext={handleNext} />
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
