import React, { useLayoutEffect, useRef, useState } from 'react';
import type { SceneProps, ShortExperiment, WebGLSceneProps } from './types';
import styles from './ShortExperimentPanel.module.css';

const failedModels = new WeakSet<ShortExperiment>();
const READY_TIMEOUT = 8000;

function supportsWebGL2() {
  const context = document.createElement('canvas').getContext('webgl2');
  if (!context) return false;
  try {
    return !context.isContextLost();
  } finally {
    context.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

class SceneBoundary extends React.Component<
  { onFailure: () => void; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFailure();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type Candidate = {
  View: React.ComponentType<WebGLSceneProps>;
  onReady: () => void;
  onFallback: () => void;
};

export default function ShortExperimentScene({
  model,
  scene,
}: {
  model: ShortExperiment;
  scene: SceneProps;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | '3d' | 'svg'>('loading');

  useLayoutEffect(() => {
    const host = container.current!;
    let active = true;
    let timeout: number | undefined;
    const dispose = () => {
      active = false;
      window.clearTimeout(timeout);
      host.removeEventListener('webglcontextlost', fallback, true);
    };
    function fallback() {
      if (!active) return;
      dispose();
      failedModels.add(model);
      setCandidate(null);
      setPhase('svg');
    }
    function ready() {
      if (!active) return;
      window.clearTimeout(timeout);
      setPhase(current => (current === 'loading' ? 'ready' : current));
    }

    // Skip an abandoned StrictMode mount. Neither probing nor a slow import blocks input.
    Promise.resolve()
      .then(async () => {
        if (!active) return;
        const forced =
          import.meta.env.VITE_SHORT_INQUIRY_3D === 'off' ||
          (import.meta.env.DEV &&
            new URLSearchParams(window.location.search).get('short3d') === 'off');
        if (forced || failedModels.has(model) || !supportsWebGL2()) {
          fallback();
          return;
        }
        host.addEventListener('webglcontextlost', fallback, true);
        timeout = window.setTimeout(fallback, READY_TIMEOUT);
        const { default: View } = await model.loadScene();
        if (active) setCandidate({ View, onReady: ready, onFallback: fallback });
      })
      .catch(fallback);
    return dispose;
  }, [model]);

  useLayoutEffect(() => {
    if (phase === 'ready' && !scene.running) setPhase('3d');
  }, [phase, scene.running]);

  const visible = phase === '3d';
  return (
    <div
      className={styles.stage}
      ref={container}
      data-renderer={visible ? '3d' : 'svg'}
      data-phase={phase}
    >
      {!visible && (
        <div className={styles.layer}>
          <model.Svg {...scene} />
        </div>
      )}
      {candidate && (
        <div
          className={styles.layer}
          aria-hidden={!visible}
          style={{ visibility: visible ? 'visible' : 'hidden' }}
        >
          <SceneBoundary onFailure={candidate.onFallback}>
            <candidate.View
              {...scene}
              onReady={candidate.onReady}
              onFallback={candidate.onFallback}
            />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}
