import type { PageDeclaration } from '../assembly/types';
import type { AnswerEntry } from '../services/submission/submoduleAdapter/types';
import { appendExperimentHistory } from '../services/submission/submoduleAdapter/appendExperimentHistory';
import { DEFAULTS } from '../services/submission/submoduleAdapter/constants';
import type { ExperimentSnapshot, ShortTask } from './types';

export function answerLength(task: ShortTask, text: string) {
  const trimmed = text.trim();
  return !trimmed || task.trimForLength ? trimmed.length : text.length;
}

export function readPageSubmission(
  task: ShortTask,
  page: PageDeclaration,
  subPageNum: number,
  values: Record<string, unknown>
) {
  const answers: AnswerEntry[] = [];
  let history: ReturnType<ShortTask['experiment']['history']> = null;
  const missingFields: string[] = [];
  let message = '';
  for (const instance of page.instances) {
    const value = values[instance.instanceId];
    const answer = (text: string) => {
      if (text.trim())
        answers.push({
          code: answers.length + 1,
          targetElement: instance.questionText || instance.fieldId,
          value: text,
        });
    };
    const missing = (reason: string) => {
      if (instance.required) {
        missingFields.push(instance.fieldId);
        message ||= reason;
      }
    };
    switch (instance.componentId) {
      case 'hci.choice.multi': {
        const confirmed = instance.options?.find(
          item => Array.isArray(value) && value.includes(item.optionId)
        );
        if (!confirmed) missing('请勾选确认已阅读注意事项。');
        else if (task.submitNotice) answer(task.submitNotice);
        break;
      }
      case 'hci.experiment.simulation': {
        const runs = (value as ExperimentSnapshot | undefined)?.runs;
        if (runs?.length) history = task.experiment.history(subPageNum, runs);
        else missing('请先完成一次实验操作。');
        break;
      }
      case 'hci.choice.single': {
        const option = instance.options?.find(item => item.optionId === value);
        if (option) answer(`${option.optionId}. ${option.label}`);
        else missing('请选择一个选项。');
        break;
      }
      case 'hci.text.input': {
        const text = typeof value === 'string' ? value : '';
        answer(text);
        const min = subPageNum === 3 ? task.minChars.design : task.minChars.reason;
        if (answerLength(task, text) < min) {
          missing(`请至少填写 ${min} 个字。`);
        }
        break;
      }
    }
  }
  return {
    answers: history
      ? appendExperimentHistory(answers, history.data, {
          targetElement: history.suffix,
          historyCodeBase: DEFAULTS.HISTORY_CODE_BASE,
        })
      : answers,
    missingFields,
    message,
  };
}
