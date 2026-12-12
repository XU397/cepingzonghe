import type { ShortExperiment } from './types';
import styles from './inquiry.module.css';

interface Props {
  text: string;
  model: ShortExperiment;
  tutorial: boolean;
}

// The declaration remains the source of the instruction text. Examples are
// non-interactive, so reading a label cannot fire a second measurement.
export default function ExperimentInstructions({ text, model, tutorial }: Props) {
  const samples = new Map<string, string>([
    ['＋', '+'], ['−', '−'], [model.runLabel, model.runLabel], ['重置', '重置'],
  ]);
  for (const param of model.parameters) {
    if (param.control === 'buttons') {
      for (const value of param.values) samples.set(value + param.unit, value + ' ' + param.unit);
    }
  }

  const choices = model.parameters.find(p => p.control === 'buttons');
  const stepper = model.parameters.find(p => p.control === 'stepper');
  const adjustment = (
    <span className={styles.keyPair}>
      <span className={styles.example}>−</span><span className={styles.example}>+</span>
    </span>
  );

  function inline(line: string) {
    return line.split(/(“[^”]+”|\d+(?:mg\/ml|米)|拍照(?=，|并)|调整(?:镜头焦距|处理时间)|调节风速仪的观测高度)/g)
      .map((part, i) => {
        const label = samples.get(part.replace(/[“”]/g, ''));
        if (label) {
          return <span key={i} className={styles.example} data-example={label === model.runLabel ? 'run' : 'key'}>{label}</span>;
        }
        if (/^(?:调整(?:镜头焦距|处理时间)|调节风速仪的观测高度)$/.test(part)) {
          return <span key={i}>用{adjustment}{part}</span>;
        }
        return part;
      });
  }

  if (!tutorial) return <p className={styles.copy}>{inline(text)}</p>;
  const leadEnd = text.indexOf('。') + 1;
  const lead = text.slice(0, leadEnd).split(/(?=通过模拟实验)/);
  const steps = text.slice(leadEnd)
    .replace(/[①②③]\s*/g, '')
    .split(/(?=单击“(?:拍照|开始|重置)”)/)
    .map(line => line.trim().replace(/，$/, '。'))
    .filter(Boolean);

  // Keep the numeric options in one row in the same order as the controls.
  // Only group a recognized instruction. Other tasks keep their original text.
  const first = steps[0] ?? '';
  const groupChoices = choices && stepper
    && first.startsWith('选择')
    && first.includes(choices.label) && first.includes(stepper.label)
    && choices.values.every(value => first.includes(value + choices.unit));
  return (
    <div className={styles.instructions}>
      {leadEnd > 0 && (
        <p className={styles.copy}>
          {lead.map(part => <span key={part}>{part}</span>)}
          <span className={styles.beside}>请在右侧操作。</span>
          <span className={styles.below}>请在下方操作。</span>
        </p>
      )}
      <ol className={styles.steps}>
        {steps.map((line, index) => (
          <li key={index}>
            {index === 0 && groupChoices && choices && stepper ? (
              <>
                选择{choices.label}，
                <span className={styles.choiceExamples}>
                  {choices.values.map(value => (
                    <span key={value} className={styles.example} data-example="key">
                      {value} {choices.unit}
                    </span>
                  ))}
                </span>
                用{adjustment}调整{stepper.label}。
              </>
            ) : inline(line)}
          </li>
        ))}
      </ol>
    </div>
  );
}
