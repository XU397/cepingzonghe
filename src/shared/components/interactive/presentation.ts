/** Optional visual slots. These never participate in declarations, values or trace events. */
export interface FieldClassNames {
  root?: string;
  label?: string;
  requiredMark?: string;
  control?: string;
  counter?: string;
  optionList?: string;
  option?: string;
  optionSelected?: string;
  optionLabel?: string;
}

export interface ChoicePresentationProps {
  classNames?: FieldClassNames;
  /** Some tasks use the option text itself rather than letter prefixes. */
  showOptionPrefix?: boolean;
}

export interface ExperimentClassNames {
  root?: string;
  heading?: string;
  controls?: string;
  parameter?: string;
  parameterLabel?: string;
  parameterGroup?: string;
  parameterValue?: string;
  parameterButton?: string;
  runButton?: string;
  resetButton?: string;
  result?: string;
}

/** Optional CSS slots for advanced mechanisms. Never serialized into declarations or trace. */
export type MechanismClassNames = Partial<Record<string, string>>;
