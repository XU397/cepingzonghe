import React, { useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  TimelinePaletteContext,
  useTimelinePaletteGroup,
  type PaletteDropTarget,
} from './timelinePaletteContext';

export function TimelinePaletteOutlet({
  instanceId,
  children,
}: {
  instanceId: string;
  children: React.ReactNode;
}) {
  const group = useTimelinePaletteGroup();
  if (!group) return <>{children}</>;
  return group.ownerInstanceId === instanceId && group.host
    ? createPortal(children, group.host)
    : null;
}

/** One physical palette, existing registered plan instances as drop destinations.
 * The owner records the real drag start; DRAG_END retains the actual target ID.
 * This controller only routes hits/previews; each board owns its state and trace.
 */
export function TimelinePaletteGroup({
  ownerInstanceId,
  className,
  paletteClassName,
  children,
}: {
  ownerInstanceId: string;
  className?: string;
  paletteClassName?: string;
  children: React.ReactNode;
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const targets = useRef(new Map<string, PaletteDropTarget>());
  const register = useCallback((target: PaletteDropTarget) => {
    targets.current.set(target.instanceId, target);
    return () => {
      if (targets.current.get(target.instanceId) === target)
        targets.current.delete(target.instanceId);
    };
  }, []);
  const locate = useCallback((x: number, y: number, grabX: number) => {
    for (const target of targets.current.values()) {
      const hit = target.hit(x, y, grabX);
      if (hit) return { target, ...hit };
    }
    return null;
  }, []);
  const clearPreview = useCallback(() => {
    for (const target of targets.current.values()) target.preview(null);
  }, []);
  const value = useMemo(
    () => ({ ownerInstanceId, host, register, locate, clearPreview }),
    [ownerInstanceId, host, register, locate, clearPreview]
  );
  return (
    <TimelinePaletteContext.Provider value={value}>
      <div className={className}>
        <div className={paletteClassName} data-timeline-common-palette>
          <div ref={setHost} style={{ position: 'relative', minWidth: 1000, height: 64 }} />
        </div>
        {children}
      </div>
    </TimelinePaletteContext.Provider>
  );
}
