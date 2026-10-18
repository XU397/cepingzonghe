import { useLayoutEffect, useRef } from 'react';
import useImageFailed from './useImageFailed';
import atlas from '../assets/route-sandbox/bus-directions.png';
import directions from '../assets/route-sandbox/bus-directions.json';
import { headingIndex, routePose } from './routeMapGeometry';

/** Visual-only motion. Does not publish answers, timers or trace events. */
export default function SandboxVehicle({ points, routeId, replayKey, playing, disabled }) {
  const ref = useRef(null),
    sprite = useRef(null),
    progress = useRef(0);
  const failed = useImageFailed(atlas);
  const pathKey = JSON.stringify(points);
  useLayoutEffect(() => {
    progress.current = 0;
  }, [routeId, replayKey]);
  useLayoutEffect(() => {
    const routePoints = JSON.parse(pathKey);
    if (routePoints.length < 2) return undefined;
    let frame = 0,
      previous = 0,
      disposed = false,
      lastHeading = -1;
    const paint = () => {
      const pose = routePose(routePoints, progress.current),
        index = headingIndex(pose.angle);
      ref.current?.setAttribute('transform', `translate(${pose.x},${pose.y})`);
      if (ref.current)
        Object.assign(ref.current.dataset, {
          x: pose.x,
          y: pose.y,
          angle: pose.angle,
          progress: progress.current,
        });
      if (lastHeading !== index && sprite.current) {
        const [x1, y1, x2, y2] = directions.sprites[index].box;
        sprite.current.setAttribute('viewBox', `${x1} ${y1} ${x2 - x1} ${y2 - y1}`);
        sprite.current.dataset.direction = directions.sprites[index].direction;
        lastHeading = index;
      }
    };
    const tick = now => {
      frame = 0;
      if (disposed || document.hidden || !playing || disabled) return;
      if (previous)
        progress.current = (progress.current + Math.min(now - previous, 100) / 6800) % 1;
      previous = now;
      paint();
      frame = requestAnimationFrame(tick);
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
      if (!disposed && !document.hidden && playing && !disabled)
        frame = requestAnimationFrame(tick);
    };
    paint();
    resume();
    document.addEventListener('visibilitychange', resume);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [pathKey, routeId, replayKey, playing, disabled]);
  if (points.length < 2) return null;
  return (
    <g ref={ref} data-testid="route-map-train" data-route-car={routeId} aria-hidden="true">
      {failed ? (
        <g>
          <rect x="-20" y="-12" width="40" height="24" rx="6" fill="#168cbc" />
          <rect x="6" y="-8" width="10" height="16" rx="2" fill="#c5edf0" />
        </g>
      ) : (
        <svg
          ref={sprite}
          x="-22"
          y="-17"
          width="44"
          height="34"
          overflow="hidden"
          preserveAspectRatio="xMidYMid meet"
        >
          <image href={atlas} width={directions.width} height={directions.height} />
        </svg>
      )}
    </g>
  );
}
