import type {
  InstanceDeclaration,
  PageDeclaration,
  PageFactEntry,
  TaskDeclaration,
} from '../../shared/assembly/types.ts';
import {
  PAGE_CONFIGS,
  QUESTION_TEXT_MAP,
  QUESTION_OPTIONS_MAP,
  MIN_CHARS,
  type PageId,
} from './mapping.ts';
import { modelIdentity, droneModel } from './model.ts';

export const timing = { noticeSeconds: 40, backgroundSeconds: 5 };
// The package represents a standalone Flow. PAGE_CONFIGS.stepIndex tracks on-screen progress only.
export const DECLARATION_PAGE_CONFIGS = PAGE_CONFIGS.map(({ pageId, subPageNum }) => ({
  pageId,
  subPageNum,
  stepIndex: 0,
}));

function content(id: string, body: string, materials?: string[]): InstanceDeclaration {
  return {
    instanceId: id,
    fieldId: id,
    componentId: 'hci.content.block',
    content: materials ? { body, materials } : { body },
  };
}

function choice(id: string, key: string): InstanceDeclaration {
  return {
    instanceId: id,
    fieldId: id,
    componentId: 'hci.choice.single',
    required: true,
    questionText: QUESTION_TEXT_MAP[key],
    options: Object.entries(QUESTION_OPTIONS_MAP[key]).map(([optionId, label]) => ({
      optionId,
      label,
    })),
  };
}

function text(id: string, key: string, placeholder: string): InstanceDeclaration {
  return {
    instanceId: id,
    fieldId: id,
    componentId: 'hci.text.input',
    required: true,
    questionText: QUESTION_TEXT_MAP[key],
    placeholder,
    presentation: { multiline: true, rows: 4 },
  };
}

function camera(id: string, required: boolean): InstanceDeclaration {
  return {
    instanceId: id,
    fieldId: id,
    componentId: 'hci.experiment.simulation',
    required,
    questionText: '无人机航拍实验记录',
    experimentModel: modelIdentity,
    presentation: { runLabel: droneModel.runLabel },
  };
}

type Lesson = Pick<PageDeclaration, 'title' | 'instances'> & {
  constraint: string;
  feedback: string;
};
const lengthRule = `去掉首尾空白后至少输入${MIN_CHARS}个字。`;
const optionalRule = '单选必答。可以继续拍照，也可以直接选择。上页画面不计入本页运行记录。';
const photoFeedback =
  '拍照后立即显示取景范围、照片与地面采样距离（厘米/像素），调整参数后等待重新拍照。重置保留本页已拍摄记录。';

const lessons: Record<PageId, Lesson> = {
  cover: {
    title: '无人机航拍科学探究',
    instances: [
      content(
        'notice',
        '本次测试作答时间共{{taskDurationMinutes}}分钟，当前是第{{taskNumber}}个任务，大约需要20分钟完成，请注意时间分配。'
      ),
      content(
        'rules',
        '请按顺序回答每页问题，上一页题目未完成作答，将无法点击进入下一页。答题时，不要提前点击“下一页”查看后面的内容，否则将无法返回上一页。遇到系统故障、死机、死循环等特殊情况时，请举手示意老师。'
      ),
      {
        instanceId: 'confirmRead',
        fieldId: 'confirmRead',
        componentId: 'hci.choice.multi',
        required: true,
        questionText: QUESTION_TEXT_MAP.confirmRead,
        options: [{ optionId: 'read', label: QUESTION_TEXT_MAP.confirmRead }],
      },
    ],
    constraint: `阅读满${timing.noticeSeconds}秒并勾选确认后开始。`,
    feedback: '显示本页阅读倒计时，结束后开放勾选。',
  },
  background: {
    title: '无人机航拍探究',
    instances: [
      content(
        'imaging',
        '无人机航拍技术是一种高效、灵活的遥感探测手段，已广泛应用于测绘、资源调查与应急救援等领域。在学校开展的无人机兴趣课上，同学们了解到，航拍成像的一个关键指标是“地面采样距离（GSD）”，它决定了照片的清晰程度。GSD数值越大，图像就越模糊。',
        ['assets/images/p01.jpg']
      ),
      content(
        'aim',
        '同学们推测，无人机的飞行高度和镜头焦距可能是影响GSD的两个关键因素，并为此展开了实验探究。让我们一起来验证这个假设，探索影响航拍清晰度的奥秘。'
      ),
    ],
    constraint: `至少阅读${timing.backgroundSeconds}秒，无需填写答案。`,
    feedback: '显示阅读剩余时间，读完可继续。',
  },
  hypothesis: {
    title: '实验设计',
    instances: [
      content(
        'field',
        '本实验旨在探究飞行高度与镜头焦距对无人机地面采样距离（GSD）的影响。选择平坦开阔的实验场地，设置三个不同飞行高度（100米、200米、300米）。'
      ),
      content(
        'procedure',
        '在同一高度下，分别调整无人机相机镜头焦距为8毫米、24毫米、50毫米，进行航拍。除高度和焦距外，确保其他参数完全一致（相机分辨率、天气条件等）。每次航拍后，通过影像处理软件计算对应的地面采样距离（GSD，单位为厘米/像素）。'
      ),
      text('controlVariableReason', 'controlVariableReason', '请写下你的假设...'),
    ],
    constraint: lengthRule,
    feedback: '显示输入字数，字数不足时提示继续填写。',
  },
  experiment_free: {
    title: '自由探索实验',
    instances: [
      content(
        'instructions',
        '接下来，我们将在计算机上通过模拟实验的方式开展探究。选择100米、200米或300米设置飞行高度，调整镜头焦距，单击“拍照”拍摄航拍照片。观察照片并查看对应的地面采样距离（GSD）。单击“重置”可重新开始。'
      ),
      camera('freeCapture', true),
    ],
    constraint:
      '初始高度为0米，焦距为24毫米。地面可调焦距，选择飞行高度后才能拍照。本页至少完成一次拍照。',
    feedback: photoFeedback,
  },
  focal_analysis: {
    title: '焦距分析',
    instances: [
      content('focalGuide', '你可以继续调整飞行高度和镜头焦距，拍照并观察地面采样距离（GSD）。'),
      camera('focalCapture', false),
      choice('minGsdFocal', 'minGsdFocal'),
    ],
    constraint: optionalRule,
    feedback: photoFeedback,
  },
  height_analysis: {
    title: '高度分析',
    instances: [
      content('heightGuide', '你可以继续拍照，比较不同飞行高度下的地面采样距离（GSD）。'),
      camera('heightCapture', false),
      choice('gsdTrend', 'gsdTrend'),
    ],
    constraint: optionalRule,
    feedback: photoFeedback,
  },
  conclusion: {
    title: '总结结论',
    instances: [
      content('referenceGraph', '图中给出了三种飞行高度下的实验数据。GSD数值越大，图像就越模糊。', [
        '飞行高度、镜头焦距与地面采样距离关系曲线（完整模型数据）',
      ]),
      choice('samePattern', 'priorityFactor'),
      text('patternReason', 'priorityReason', '请写下你的理由...'),
    ],
    constraint: '完成是非选择并说明理由。' + lengthRule,
    feedback: '未做选择或理由不足时提示补充，提交成功后结束本任务。',
  },
};

function pageFacts({ instances, constraint, feedback }: Lesson): PageFactEntry[] {
  const facts = instances.map(
    ({ instanceId, content, questionText }): PageFactEntry => ({
      id: instanceId,
      kind: content ? 'material' : 'actionable_object',
      description: content?.body ?? questionText!,
      sourceInstanceId: instanceId,
    })
  );
  return [
    ...facts,
    { id: 'completion', kind: 'constraint', description: constraint },
    { id: 'response', kind: 'system_feedback', description: feedback },
  ];
}

export const TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g8-drone-imaging',
  moduleName: '无人机航拍交互课堂',
  declarationVersion: '1.0.0',
  taskFamily: 'science_inquiry_short',
  source: { repo: 'cp', path: 'src/submodules/g8-drone-imaging/declaration.ts' },
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' },
  ],
  pages: DECLARATION_PAGE_CONFIGS.map(({ pageId, subPageNum }) => {
    const lesson = lessons[pageId];
    return {
      pageId,
      pageType: 'DRONE_' + pageId.toUpperCase(),
      order: subPageNum,
      title: lesson.title,
      instances: lesson.instances,
      facts: pageFacts(lesson),
    };
  }),
};
