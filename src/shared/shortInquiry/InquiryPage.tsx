import ExperimentInstructions from './ExperimentInstructions';
import ShortExperimentPanel from './ShortExperimentPanel';
import { answerLength } from './pageSubmission';
import { useAssemblyPage } from '../assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '../assembly/types';
import DeclarativeContent from '../components/interactive/DeclarativeContent';
import DeclarativeTextInput from '../components/interactive/DeclarativeTextInput';
import DeclarativeMultiChoice from '../components/interactive/DeclarativeMultiChoice';
import DeclarativeSingleChoice from '../components/interactive/DeclarativeSingleChoice';
import type { ShortExperimentPanelProps, ShortTask } from './types';
import styles from './inquiry.module.css';

interface Props extends Omit<ShortExperimentPanelProps, 'instance'> {
  task: ShortTask;
  subPageNum: number;
  taskNumber: number;
  minutes: number;
  reading: boolean;
}

const slots = {
  root: styles.field,
  label: styles.question,
  requiredMark: styles.mark,
  control: styles.text,
  optionList: styles.options,
  option: styles.option,
  optionSelected: styles.selected,
  optionLabel: styles.optionLabel,
};

export default function InquiryPage({
  task,
  model,
  subPageNum,
  initial,
  onSnapshot,
  taskNumber,
  minutes,
  reading: locked,
}: Props) {
  const { pageDeclaration: page, getInstanceValue } = useAssemblyPage();
  const Media = task.media?.[subPageNum];
  const experiment = page.instances.find(i => i.componentId === 'hci.experiment.simulation');
  const material = page.instances.filter(i => i.componentId === 'hci.content.block');
  // Some declarations put the task title on the first notice block.
  const coverTitle = subPageNum === 1 ? material[0]?.content?.title : undefined;
  const questions = page.instances.filter(i => !material.includes(i) && i !== experiment);
  const expand = (text: string) =>
    text
      .replaceAll('{{taskDurationMinutes}}', String(minutes))
      .replaceAll('{{taskNumber}}', String(taskNumber));
  const renderQuestion = (instance: InstanceDeclaration) => {
    const key = instance.instanceId;
    switch (instance.componentId) {
      case 'hci.choice.multi':
        return (
          <fieldset key={key} disabled={locked} className={styles.confirm}>
            <DeclarativeMultiChoice
              instance={instance}
              classNames={slots}
              showOptionPrefix={false}
            />
          </fieldset>
        );
      case 'hci.choice.single':
        return <DeclarativeSingleChoice key={key} instance={instance} classNames={slots} />;
      case 'hci.text.input': {
        const min = subPageNum === 3 ? task.minChars.design : task.minChars.reason;
        const value = String(getInstanceValue(key) ?? '');
        const count = answerLength(task, value);
        const limit = instance.presentation?.maxLength;
        return (
          <div key={key} className={styles.writing}>
            <DeclarativeTextInput
              instance={instance}
              multiline
              rows={subPageNum === 3 ? 5 : 3}
              {...instance.presentation}
              classNames={slots}
            />
            <div className={styles.hint}>
              <span>至少 {min} 个字</span>
              <span>
                {count}
                {limit ? ` / ${limit}` : ''} 字
              </span>
            </div>
          </div>
        );
      }
      default:
        throw new Error(`不支持的探究字段 ${instance.componentId}`);
    }
  };
  const renderBody = (text: string) => {
    if (experiment) {
      return <ExperimentInstructions text={text} model={model} tutorial={subPageNum === 4} />;
    }
    if (subPageNum === 1) {
      const rules = text.split(/(?<=。)\s*/).filter(Boolean);
      return (
        <div className={styles.rules}>
          {rules.map((sentence, index) => (
            <p key={index} className={styles.copy}>{sentence}</p>
          ))}
        </div>
      );
    }
    if (subPageNum === 3 && text.includes('\n')) {
      return (
        <div className={styles.method}>
          {text.split('\n').map((line, i) => {
            const number = line.match(/^(?:([1-4])）|([①②③④]))\s*/);
            if (!number) return <p key={i} className={styles.copy}>{line}</p>;
            return (
              <p key={i} className={styles.copy}>
                <span className={styles.stepNumber}>{number[1] ?? '①②③④'.indexOf(number[2]) + 1}</span>
                <span>{line.slice(number[0].length)}</span>
              </p>
            );
          })}
        </div>
      );
    }
    return <p className={styles.copy}>{text}</p>;
  };
  const reading = (
    <div className={styles.reading}>
      {material.map(instance => (
        <DeclarativeContent
          key={instance.instanceId}
          instance={
            instance.content
              ? {
                  // Material references are asset IDs. The task's visual slot displays those resources.
                  ...instance,
                  content: {
                    ...instance.content,
                    ...(coverTitle && instance === material[0] && { title: undefined }),
                    body: expand(instance.content.body),
                    materials: undefined,
                  },
                }
              : instance
          }
          classNames={{ root: styles.material, title: styles.headline, body: styles.copy }}
          renderBody={renderBody}
        />
      ))}
    </div>
  );
  const visual = Media && (
    <div className={styles.visual}>
      <Media />
    </div>
  );
  const fields = questions.length > 0 && (
    <div className={styles.questions}>{questions.map(renderQuestion)}</div>
  );
  const heading = (
    <header className={styles.header}>
      <h1 className={styles.title}>{coverTitle || page.title}</h1>
    </header>
  );
  if (experiment) {
    return (
      <article className={`${styles.shell} ${styles.lab}`} data-page-id={page.pageId} data-sub-page={subPageNum}>
        <div className={styles.prompt} data-experiment-prompt>
          {heading}
          {reading}
          {fields}
        </div>
        <ShortExperimentPanel
          instance={experiment}
          model={model}
          initial={initial}
          onSnapshot={onSnapshot}
        />
      </article>
    );
  }
  return (
    <article className={styles.shell} data-page-id={page.pageId} data-sub-page={subPageNum}>
      {heading}
      <div className={visual ? styles.split : styles.column}>
        <div className={styles.column}>
          {reading}
          {subPageNum === 7 ? visual : fields}
        </div>
        {subPageNum === 7 ? fields : visual}
      </div>
    </article>
  );
}
