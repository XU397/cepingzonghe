import type { ComponentType, ReactNode } from 'react';
import type { InstanceDeclaration, TaskDeclaration } from '../assembly/types';
import type { SubmoduleProps } from '../types/flow';

export type Parameters = Record<string, number>;
export type Reading = Record<string, number>;
export interface ShortRun {
  params: Parameters;
  result: Reading;
  timestamp: string;
  expRunId: string;
  runIndex: number;
}

/** A page may show a previous observation without claiming it as a new run. */
export interface ExperimentSnapshot {
  params: Parameters;
  current: ShortRun | null;
  runs: ShortRun[];
  resetCount: number;
  busy: boolean;
}

export interface SceneProps {
  params: Parameters;
  result: Reading | null;
  running: boolean;
  progress: number;
  reducedMotion: boolean;
}

export interface WebGLSceneProps extends SceneProps {
  onReady: () => void;
  onFallback: (error?: unknown) => void;
}

export interface ShortExperiment {
  modelId: string;
  modelVersion: string;
  parameters: Array<{
    id: string;
    label: string;
    unit: string;
    initial: number;
    values: number[];
    control: 'buttons' | 'stepper';
  }>;
  durationMs: number;
  runLabel: string;
  canRun: (params: Parameters) => boolean;
  allowResetWhileRunning: boolean;
  carryObservation: boolean;
  compute: (params: Parameters) => Reading;
  Svg: ComponentType<SceneProps>;
  loadScene: () => Promise<{ default: ComponentType<WebGLSceneProps> }>;
  renderReading: (scene: SceneProps) => ReactNode;
  /** Only materialize history on the legacy answer pages that expect it. */
  history: (subPageNum: number, runs: ShortRun[]) => { suffix: string; data: unknown } | null;
}

export interface ShortExperimentPanelProps {
  instance: InstanceDeclaration;
  model: ShortExperiment;
  initial?: ExperimentSnapshot;
  onSnapshot: (value: ExperimentSnapshot) => void;
}

export interface ShortTask {
  declaration: TaskDeclaration;
  mapping: ReadonlyArray<{ pageId: string; subPageNum: number; stepIndex: number }>;
  experiment: ShortExperiment;
  noticeSeconds: number;
  backgroundSeconds: number;
  minChars: { design: number; reason: number };
  trimForLength: boolean;
  /** Preserve the original answer wire value, or log confirmation without a scored answer. */
  submitNotice: string | false;
  accent: string;
  coverClassName?: string;
  /** Original illustrations and the task's reference chart, keyed by subpage. */
  media?: Partial<Record<number, ComponentType>>;
  restoreLegacy?: (pageId: string, stepIndex: number) => Record<string, unknown>;
}

export interface ShortInquiryProps extends SubmoduleProps {
  task: ShortTask;
  artifacts: {
    schemaVersionLiteral: string;
    fieldRegistryVersion: string;
    fieldRegistryHash: string;
    contentRegistryVersion: string;
    contentRegistryHash: string;
  };
  fieldRegistry: unknown;
  contentRegistry: unknown;
}
