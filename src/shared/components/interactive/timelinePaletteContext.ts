import { createContext, useContext } from 'react';
import type { TimelineItemDeclaration } from '@shared/assembly/types';
import type { TimelinePlanSnapshot } from './DeclarativeTimelinePlanBoard';

export interface PaletteDropTarget {
  instanceId: string;
  hit: (_x: number, _y: number, _grabX: number) => { trackId: string; startMinute: number } | null;
  preview: (_value: { trackId: string; startMinute: number; width: number } | null) => void;
  place: (
    _item: TimelineItemDeclaration,
    _trackId: string,
    _startMinute: number
  ) => TimelinePlanSnapshot;
}
interface PaletteGroup {
  ownerInstanceId: string;
  host: HTMLDivElement | null;
  register: (_target: PaletteDropTarget) => () => void;
  locate: (
    _x: number,
    _y: number,
    _grabX: number
  ) => { target: PaletteDropTarget; trackId: string; startMinute: number } | null;
  clearPreview: () => void;
}
export const TimelinePaletteContext = createContext<PaletteGroup | null>(null);
export const useTimelinePaletteGroup = () => useContext(TimelinePaletteContext);
