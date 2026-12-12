import type {
  InstanceDeclaration,
  PageDeclaration,
  PageFactEntry,
  TaskDeclaration,
} from '../../shared/assembly/types.ts';
import {
  PAGE_CONFIGS,
  PAGE_DESC_MAP,
  QUESTION_TEXT_MAP,
  QUESTION_OPTIONS_MAP,
  type PageId,
} from './mapping.ts';
import { germination, modelReference } from './model.ts';

export const DECLARATION_PAGE_CONFIGS = PAGE_CONFIGS.map(({ pageId, subPageNum }) => ({
  pageId,
  subPageNum,
  stepIndex: 0,
}));

export const noticeSeconds = 38;
export const minChars = { design: 5, reason: 10 };

function material(
  fieldId: string,
  body: string,
  materials: string[] = [],
  title?: string
): InstanceDeclaration {
  return {
    instanceId: 'inst_' + fieldId,
    fieldId,
    componentId: 'hci.content.block',
    content: { body, materials, ...(title && { title }) },
  };
}

function question(fieldId: string, key: string, placeholder?: string): InstanceDeclaration {
  const base = {
    instanceId: 'inst_' + fieldId,
    fieldId,
    questionText: QUESTION_TEXT_MAP[key],
    required: true,
  };
  if (placeholder)
    return {
      ...base,
      componentId: 'hci.text.input',
      presentation: { multiline: true, rows: 6 },
      placeholder,
    };
  return {
    ...base,
    componentId: 'hci.choice.single',
    options: Object.entries(QUESTION_OPTIONS_MAP[key]).map(([optionId, label]) => ({
      optionId,
      label,
    })),
  };
}

function experiment(fieldId: string, required: boolean): InstanceDeclaration {
  return {
    instanceId: 'inst_' + fieldId,
    fieldId,
    componentId: 'hci.experiment.simulation',
    required,
    questionText: '实验历史',
    experimentModel: modelReference,
    presentation: { runLabel: germination.runLabel },
  };
}

function page(
  pageId: PageId,
  pageType: string,
  instances: InstanceDeclaration[],
  constraint: string
): PageDeclaration {
  const order = DECLARATION_PAGE_CONFIGS.find(p => p.pageId === pageId)!.subPageNum;
  const facts: PageFactEntry[] = instances.map(
    ({ instanceId, content, questionText, componentId }) => ({
      kind: content ? 'material' : 'actionable_object',
      id: 'fact_' + instanceId,
      sourceInstanceId: instanceId,
      description: content
        ? [content.title, content.body, ...(content.materials ?? [])].filter(Boolean).join(' ')
        : componentId === 'hci.experiment.simulation'
          ? '设置菟丝子水浸液浓度和处理时间，开始或重置模拟实验。'
          : questionText!,
    })
  );
  facts.push({ kind: 'constraint', id: 'completion', description: constraint });
  const simulation = instances.find(i => i.experimentModel);
  if (simulation) {
    facts.push(
      {
        kind: 'constraint',
        id: 'settings',
        sourceInstanceId: simulation.instanceId,
        description:
          '浓度可取0、5或10 mg/ml，处理时间为1至7天。初始为0 mg/ml、4天，运行中不能调参、重置或重复开始。',
      },
      {
        kind: 'system_feedback',
        id: 'reading',
        sourceInstanceId: simulation.instanceId,
        description:
          '实验持续3.5秒，到期显示100颗种子的萌发情况和发芽率。调参清空读数，重置保留已完成的记录。上页读数可继续观察，不算本页运行。',
      }
    );
  }
  return { pageId, pageType, order, title: PAGE_DESC_MAP[pageId], instances, facts };
}

export const TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g8-mikania-experiment',
  moduleName: '8年级薇甘菊防治-交互实验',
  declarationVersion: '1.0.0',
  taskFamily: 'science_inquiry_short',
  source: { repo: 'cp', path: 'src/submodules/g8-mikania-experiment/declaration.ts' },
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' },
  ],
  pages: [
    page(
      'page_00_notice',
      'MIKANIA_NOTICE',
      [
        material(
          'notice',
          '本次任务作答时间为{{taskDurationMinutes}}分钟，当前是第{{taskNumber}}个任务，请注意时间分配。请按顺序回答每页问题，上一页题目未完成作答，将无法点击进入下一页。答题时，不要提前点击“下一页”查看后面的内容，否则将无法返回上一页。遇到系统故障、死机、死循环等特殊情况时，请举手示意老师。',
          [],
          '薇甘菊防治科学探究'
        ),
        {
          fieldId: 'notice_confirm',
          instanceId: 'inst_notice_confirm',
          componentId: 'hci.choice.multi',
          questionText: '注意事项确认',
          required: true,
          options: [{ optionId: 'read', label: '我已阅读并理解上述注意事项' }],
        },
      ],
      `阅读${noticeSeconds}秒后可勾选确认，勾选后继续。`
    ),
    page(
      'page_01_intro',
      'MIKANIA_BACKGROUND',
      [
        material(
          'invasion',
          '薇甘菊是一种侵略性极强的喜光藤本植物，原产于南美洲，现已在我国华南地区广泛蔓延。它能通过种子和茎节快速繁殖，攀附在其他植物上形成厚密的覆盖层，阻挡阳光，导致被覆盖植物因无法进行光合作用而死亡，严重威胁本地生态系统的平衡。',
          ['薇甘菊.jpg'],
          '实验背景'
        ),
        material(
          'biocontrol',
          '在研究其生物防治方法时，科学家们发现可以引入菟丝子（读音：tù sī zǐ，一种寄生植物）来抑制薇甘菊的生长。菟丝子会寄生在薇甘菊上，吸取其养分，从而达到控制薇甘菊蔓延的目的。让我们通过实验来探究菟丝子对薇甘菊种子萌发的影响。',
          ['菟丝子.jpg'],
          '防治方案'
        ),
      ],
      '阅读背景和两种植物的图片后可直接继续。'
    ),
    page(
      'page_02_step_q1',
      'MIKANIA_DESIGN',
      [
        material(
          'procedure',
          [
            '本实验旨在探究菟丝子（tù sī zǐ）水浸液对薇甘菊种子发芽的抑制作用，并分析其浓度效应。实验步骤如下：',
            '1）准备300颗健康且大小一致的薇甘菊种子，平均分成3组；',
            '2）分别用浓度为0mg/ml，5mg/ml，10mg/ml的菟丝子水浸液对三组种子进行浸泡处理；',
            '3）准备三个装有相同类型和质量土壤的培养皿，将处理后的三组种子分别播种于对应的培养皿中，每皿100颗；',
            '4）除水浸液浓度外，确保其他条件（如温度、光照）完全相同。连续观察7天，每日定时记录各组种子的发芽率。',
          ].join('\n'),
          ['培养皿.jpg']
        ),
        question('seed_number', 'Q1', `请输入您的答案（至少${minChars.design}个字符）...`),
      ],
      `写出原因，至少${minChars.design}个字符。`
    ),
    page(
      'page_03_sim_exp',
      'MIKANIA_SIMULATION',
      [
        material(
          'instructions',
          '接下来，我们将在计算机上通过模拟实验的方式开展探究。选择0mg/ml、5mg/ml或10mg/ml设置菟丝子水浸液浓度，调整处理时间。单击“开始”，观察培养皿中种子的生长。实验结束后查看种子发芽率。单击“重置”，可重新开始。'
        ),
        experiment('practice', true),
      ],
      '至少完成一次模拟实验。'
    ),
    page(
      'page_04_q2_data',
      'MIKANIA_DATA',
      [
        material('comparison', '你可以继续进行模拟实验，观察不同浓度下薇甘菊种子的发芽情况。'),
        experiment('comparison_experiment', false),
        question('inhibition', 'Q2'),
      ],
      '选择一项即可继续，本页实验可选。'
    ),
    page(
      'page_05_q3_trend',
      'MIKANIA_TREND',
      [
        material('trend', '你可以继续进行模拟实验，分析浓度与发芽率的关系。'),
        experiment('trend_experiment', false),
        question('rate_change', 'Q3'),
      ],
      '选择一项即可继续，本页实验可选。'
    ),
    page(
      'page_06_q4_conc',
      'MIKANIA_CONCLUSION',
      [
        material('chart', '图中展示了三种浓度下薇甘菊种子连续7天的发芽率。', [
          '薇甘菊种子发芽率趋势图',
        ]),
        question('judgment', 'Q4a'),
        question('reason', 'Q4b', '请输入您的结论理由...'),
      ],
      `选择是或否，结合图中数据说明理由，至少${minChars.reason}个字符。`
    ),
  ],
};
