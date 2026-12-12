import type { InstanceDeclaration, PageDeclaration, PageFactEntry, TaskDeclaration } from '../../shared/assembly/types.ts';
import { PAGE_CONFIGS, QUESTION_OPTIONS_MAP, QUESTION_TEXT_MAP, type PageId } from './mapping.ts';
import { MODEL_REF, windModel } from './windModel.ts';

export const DECLARATION_PAGE_CONFIGS = PAGE_CONFIGS.map(({ pageId, subPageNum }) =>
  ({ pageId, subPageNum, stepIndex: 0 }));

export const NOTICE_SECONDS = 30;
export const BACKGROUND_SECONDS = 5;
export const MIN_CHARS = 10;
const base = 'src/submodules/g8-pv-sand-experiment/';
const panorama = base + 'assets/images/pv-sand-background.jpg';

function material(id: string, body: string, materials?: string[]): InstanceDeclaration {
  return { instanceId: id, fieldId: id, componentId: 'hci.content.block', content: { body, ...(materials && { materials }) } };
}

function choice(id: string, question: string): InstanceDeclaration {
  return {
    instanceId: id, fieldId: id, componentId: 'hci.choice.single', required: true,
    questionText: QUESTION_TEXT_MAP[question],
    options: Object.entries(QUESTION_OPTIONS_MAP[question]).filter(([key]) => /^[A-D]$/.test(key))
      .map(([optionId, label]) => ({ optionId, label })),
  };
}

function text(id: string, question: string): InstanceDeclaration {
  return {
    instanceId: id, fieldId: id, componentId: 'hci.text.input', required: true,
    questionText: QUESTION_TEXT_MAP[question], placeholder: '请写出你的理由（至少' + MIN_CHARS + '字）',
    presentation: { multiline: true, rows: 4 },
  };
}

function experiment(id: string, required: boolean): InstanceDeclaration {
  return {
    instanceId: id, fieldId: id, componentId: 'hci.experiment.simulation', required,
    experimentModel: MODEL_REF, presentation: { runLabel: windModel.runLabel },
    questionText: '有板区和无板区的风速测量',
  };
}

function page(pageId: PageId, title: string, instances: InstanceDeclaration[], constraint: string, feedback: string): PageDeclaration {
  const config = PAGE_CONFIGS.find(p => p.pageId === pageId)!;
  const facts: PageFactEntry[] = instances.map(instance => ({
    id: instance.instanceId, sourceInstanceId: instance.instanceId,
    kind: instance.content ? 'material' : 'actionable_object',
    description: instance.content ? '默认显示：' + instance.content.body : instance.experimentModel
      ? '用加减键同步调整观测高度（20、50、100厘米），开始双区采样或重置。'
      : instance.questionText!,
  }));
  facts.push({ kind: 'constraint', id: 'requirements', description: constraint },
    { kind: 'system_feedback', id: 'feedback', description: feedback });
  return { pageId, pageType: 'PV_SAND_' + pageId.toUpperCase(), order: config.subPageNum, title, instances, facts };
}

const sampling = '未设置高度时不可开始。采样2秒后同时显示两区风速（米/秒），重置可取消采样。';
const optional = '必须选择一个选项，本页测量可选。';

export const TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g8-pv-sand-experiment', moduleName: '光伏治沙科学探究',
  declarationVersion: '1.0.0', taskFamily: 'science_inquiry_short',
  source: { repo: 'cp', path: base + 'declaration.ts' },
  contractRefs: [{ contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' }],
  pages: [
    page('instructions_cover', '光伏治沙科学探究', [
      material('notice', '本次作答时间共 {{taskDurationMinutes}} 分钟，当前是第 {{taskNumber}} 个任务，大约需要20分钟完成，请注意时间分配。\n请按顺序回答每页问题，上一页题目未完成作答，将无法点击进入下一页。\n答题时，不要提前点击“下一页”查看后面的内容，否则将无法返回上一页。\n遇到系统故障、死机、死循环等特殊情况时，请举手示意老师。', [panorama]),
      { instanceId: 'confirmation', fieldId: 'confirmation', componentId: 'hci.choice.multi', required: true,
        questionText: '阅读确认', options: [{ optionId: 'read', label: '我已阅读并理解上述注意事项' }] },
    ], '阅读满' + NOTICE_SECONDS + '秒并勾选确认。', '显示本页阅读倒计时，到时可勾选。'),
    page('background_notice', '项目背景', [
      material('project', '2024年11月，中国库布齐沙漠通过“光伏项目”成功使6000多平方公里沙漠变为“能源绿洲”。\n这一成就引发了同学们的思考：光伏板为何能有效减少水分蒸发，以实现保水治沙？他们推测，改变地表风速可能是关键机制。\n为此，同学们设计了一项实地观测研究，以探究光伏板对风速的影响。', [panorama]),
      material('hypothesis', '研究假设：光伏板通过改变地表风速，减少水分蒸发，实现保水治沙效果。'),
    ], '至少阅读' + BACKGROUND_SECONDS + '秒。', '倒计时结束后可进入实验方案设计。'),
    page('experiment_design', '实验方案设计', [
      material('design', '本实验旨在探究光伏板是否通过影响风速来调节土壤水分蒸发。实验步骤如下：\n① 在光伏治沙基地内选取相邻的两块区域：光伏板正下方和裸露地带。\n② 在每个区域内，分别于20厘米、50厘米和100厘米高度设置风速仪。\n③ 实验开始后，记录各风速仪测得的风速值。\n通过对比两个区域不同高度的风速数据，分析光伏板对风速的影响规律。',
        [base + 'assets/images/experiment-with-panel.png', base + 'assets/images/experiment-no-panel.png']),
      text('designReason', 'Q1'),
    ], '去除首尾空白后至少' + MIN_CHARS + '个字符。', '回答不足时提示补充实验设计原因。'),
    page('tutorial_simulation', '模拟实验教程', [
      material('tutorial', '接下来，我们将在计算机上通过模拟实验的方式开展探究。\n① 单击“＋”或“−”，同步调整两台风速仪的观测高度。请选择20、50或100厘米。\n② 单击“开始”，系统自动采集数据，2秒后同时显示两个区域的风速。\n③ 单击“重置”可取消本次采样，重新开始。'),
      experiment('tutorialWind', true),
    ], '至少完成一次有效高度的测量。', sampling),
    page('experiment_task1', '实验探究一', [
      material('comparison', '调节风速仪的观测高度，比较同一高度下有板区和无板区的风速。'),
      experiment('comparisonWind', false), choice('experiment1Choice', 'Q2'),
    ], optional, sampling),
    page('experiment_task2', '实验探究二', [
      material('trend', '观察不同高度下有板区和无板区的风速变化。'),
      experiment('trendWind', false), choice('experiment2Analysis', 'Q3'),
    ], optional, sampling),
    page('conclusion_analysis', '结论分析', [
      material('chart', '对照有板区和无板区在三个高度的风速测量数据，作出判断并说明理由。',
        [base + 'WindChart.tsx', base + 'constants/windSpeedData.ts']),
      choice('selectedOption', 'Q4a'), text('reason', 'Q4b'),
    ], '选择一个选项并填写理由，去除首尾空白后至少' + MIN_CHARS + '个字符。', '显示双区风速折线图，缺少选择或理由不足时提示补充。'),
  ],
};
