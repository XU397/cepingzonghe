import type { ExperimentModel } from '@shared/experiment/types';
import type { BrowningResultRow } from '../components/BananaConditionCards';
// 实验模型和逐日观察共用同一份参数域及结果表。
interface ConditionConfig {
  id: string;
  origin: string;
  temperature: string;
}

const CONDITIONS: ConditionConfig[] = [
  { id: 'hainan-2', origin: '海南', temperature: '2℃' },
  { id: 'hainan-10', origin: '海南', temperature: '10℃' },
  { id: 'hainan-18', origin: '海南', temperature: '18℃' },
  { id: 'philippines-2', origin: '菲律宾', temperature: '2℃' },
  { id: 'philippines-10', origin: '菲律宾', temperature: '10℃' },
  { id: 'philippines-18', origin: '菲律宾', temperature: '18℃' },
];

const RESULT_TABLE: Record<number, number[]> = {
  0: [0, 0, 0, 0, 0, 0],
  3: [0.05, 0.03, 0.04, 0.03, 0.02, 0.03],
  6: [0.35, 0.04, 0.06, 0.65, 0.03, 0.05],
  9: [0.8, 0.05, 0.08, 0.9, 0.04, 0.07],
  12: [1, 0.23, 0.4, 1, 0.1, 0.2],
  15: [1, 0.33, 0.46, 1, 0.25, 0.27],
};

export const buildSimulationResults = (day: number): BrowningResultRow[] =>
  CONDITIONS.map((condition, index) => ({
    origin: condition.origin,
    temperature: condition.temperature,
    browning: RESULT_TABLE[day]?.[index] ?? 0,
  }));

const bananaData: Pick<ExperimentModel, 'params' | 'compute'> = {
  params: [
    {
      paramId: 'exp_param_days',
      paramName: 'days',
      label: '储存天数',
      domain: { kind: 'range', min: 0, max: 15, step: 3, unit: '天' },
      initialValue: 0,
    },
  ],
  compute: values => {
    const day = Number(values.days);
    return {
      day,
      results: buildSimulationResults(day),
    };
  },
};
export default bananaData;
