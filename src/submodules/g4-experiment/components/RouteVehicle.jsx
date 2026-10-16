import { useLayoutEffect, useRef } from 'react';
import styles from './RouteVehicle.module.css';

/** Pure visual motion: no answer updates, timers or trace events. */
export default function RouteVehicle({ points, routeId, replayKey }) {
  const ref = useRef(null);
  const pathKey = JSON.stringify(points);
  useLayoutEffect(() => {
    const car = ref.current;
    const routePoints = JSON.parse(pathKey);
    if (!car || routePoints.length < 2 || typeof car.animate !== 'function') return;
    const animation = car.animate(
      routePoints.map((point, i) => ({
        left: `${point.x}%`,
        top: `${point.y}%`,
        offset: i / (routePoints.length - 1),
      })),
      { duration: 6800, iterations: Infinity, easing: 'linear' }
    );
    return () => animation.cancel();
  }, [pathKey, routeId, replayKey]);
  if (!points.length) return null;
  return (
    <span
      ref={ref}
      className={styles.car}
      data-testid="route-map-train"
      data-route-car={routeId}
      aria-hidden="true"
      style={{ left: `${points[0].x}%`, top: `${points[0].y}%` }}
    >
      <svg
        width="25"
        height="25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4" y="3" width="16" height="16" rx="4" fill="currentColor" />
        <path d="M7 7h10v5H7z" fill="white" stroke="white" />
        <path d="M12 7v5" stroke="#245b82" />
        <circle cx="8" cy="16" r="1" fill="white" stroke="white" />
        <circle cx="16" cy="16" r="1" fill="white" stroke="white" />
        <path d="m8 19-2 3m10-3 2 3M7 21h10" />
      </svg>
    </span>
  );
}
