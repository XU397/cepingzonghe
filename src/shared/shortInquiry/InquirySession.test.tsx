import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { buildTaskFieldRegistry, buildTaskContentRegistry } from '../assembly/export/taskRegistry';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../assembly/builtinComponentDeclarations';
import type { InstanceDeclaration, TaskDeclaration } from '../assembly/types';
import type { ShortInquiryProps } from './types';
import InquirySession from './ShortInquiryAssessment';

const send = vi.hoisted(() => vi.fn());
vi.mock('@shared/services/apiService.js', () => ({ submitPageMarkData: send }));
vi.mock('@/context/AppContext.jsx', async () => ({
  default: (await import('react')).createContext(null),
}));
vi.mock('@shared/ui/TimerDisplay/TimerContainer', () => ({
  default: ({ scope, onTimeout }: { scope: string; onTimeout: () => void }) => (
    <button onClick={onTimeout}>{scope}</button>
  ),
}));

const single = {
  instanceId: 'pick',
  fieldId: 'choice',
  required: true,
  componentId: 'hci.choice.single',
  questionText: '是否一致？',
  options: [
    { optionId: 'A', label: '是' },
    { optionId: 'B', label: '否' },
  ],
};
const text = {
  instanceId: 'reason',
  fieldId: 'why',
  required: true,
  componentId: 'hci.text.input',
  questionText: '说明理由',
};
const simulation = {
  instanceId: 'lab',
  fieldId: 'simulate',
  componentId: 'hci.experiment.simulation',
};
const fields: InstanceDeclaration[][] = [
  [
    {
      instanceId: 'notice',
      fieldId: 'confirm',
      required: true,
      componentId: 'hci.choice.multi',
      questionText: '阅读确认',
      options: [{ optionId: 'read', label: '我已阅读' }],
    },
  ],
  [],
  [text],
  [{ ...simulation, required: true }],
  [simulation, single],
  [simulation, single],
  [single, text],
];
const declaration: TaskDeclaration = {
  moduleId: 'g8-drone-imaging',
  moduleName: '实验课堂',
  declarationVersion: '1.0.0',
  taskFamily: 'science_inquiry_short',
  contractRefs: [],
  source: { repo: 'cp', path: 'test' },
  pages: fields.map((items, i) => ({
    pageId: 'page' + (i + 1),
    order: i + 1,
    title: '第' + (i + 1) + '页',
    pageType: 'TEST_' + i,
    facts: [],
    instances: [
      {
        componentId: 'hci.content.block',
        fieldId: 'material',
        instanceId: 'reading',
        content: {
          body: i === 0 ? '第{{taskNumber}}个任务，限时{{taskDurationMinutes}}分钟' : '阅读材料',
        },
      },
      ...items,
    ],
  })),
};
const fieldRegistry = buildTaskFieldRegistry(declaration, BUILTIN_COMPONENT_DECLARATIONS, () =>
  'a'.repeat(64)
);
const contentRegistry = buildTaskContentRegistry(declaration, BUILTIN_COMPONENT_DECLARATIONS, () =>
  'b'.repeat(64)
);

function props(page: number, examNo = '001') {
  return {
    userContext: { user: { batchCode: 'batch', examNo } } as ShortInquiryProps['userContext'],
    flowContext: {
      flowId: 'abc',
      stepIndex: 2,
      submoduleId: declaration.moduleId,
      updateModuleProgress: vi.fn(),
      onComplete: vi.fn(),
      onTimeout: vi.fn(),
    },
    initialPageId: 'page' + page,
    task: {
      declaration,
      noticeSeconds: 40,
      backgroundSeconds: 5,
      submitNotice: '已确认',
      accent: '#126255',
      minChars: { design: 6, reason: 6 },
      trimForLength: true,
      experiment: {
        modelId: 'fixture',
        modelVersion: '1',
        parameters: [],
        durationMs: 2000,
        runLabel: '开始测量',
        canRun: () => true,
        allowResetWhileRunning: true,
        carryObservation: true,
        compute: () => ({ result: 0 }),
        Svg: () => <div>观察窗口</div>,
        loadScene: async () => ({ default: () => null }),
        renderReading: scene => (scene.result ? '读数为零' : '等待测量'),
        history: (_, runs) => ({ suffix: '实验历史', data: runs }),
      },
      mapping: declaration.pages.map(({ pageId }, i) => ({
        pageId,
        stepIndex: i,
        subPageNum: i + 1,
      })),
    } as ShortInquiryProps['task'],
    fieldRegistry,
    contentRegistry,
    artifacts: {
      schemaVersionLiteral: 'hci-common-l2-contract-1.1.0',
      fieldRegistryVersion: fieldRegistry.registry_version,
      fieldRegistryHash: fieldRegistry.registry_hash,
      contentRegistryVersion: contentRegistry.registry_version,
      contentRegistryHash: contentRegistry.registry_hash,
    },
  };
}
const next = () => fireEvent.click(screen.getByTestId('frame-next-button'));
const existingLegacyOwner = () =>
  localStorage.setItem(
    'module.g8-drone-imaging.shortInquiry.legacyOwner',
    JSON.stringify({
      moduleId: declaration.moduleId,
      batchCode: 'batch',
      examNo: '001',
      flowId: 'abc',
      stepIndex: 2,
    })
  );

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  localStorage.clear();
  send.mockReset().mockResolvedValue({ code: 200 });
});
afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  vi.useRealTimers();
});

it.each([1, 2, 3, 4, 5, 6, 7])('第 %i 页的标题栏只展示本页主标题', page => {
  render(<InquirySession {...props(page)} />);
  const title = screen.getByRole('heading', { level: 1, name: '第' + page + '页' });
  expect(title.closest('header')?.textContent).toBe(title.textContent);
});

it('第 3 个任务末页拦截漏答、提交未失焦全文，只推进一次，真实任务级校验通过', async () => {
  const setup = props(7);
  render(<InquirySession {...setup} />);
  expect(screen.getByText('flow::abc::g8-drone-imaging::2::task')).toBeInTheDocument();
  await act(async () => {
    next();
  });
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText('A. 是'));
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '我的完整新理由' } });
  await act(async () => {
    next();
    next();
  });
  expect(send).toHaveBeenCalledTimes(1);
  const { mark } = send.mock.calls[0][0];
  expect(mark.pageNumber).toBe('3.07');
  expect(mark.pageDesc).toBe('[abc/g8-drone-imaging/2] 第7页');
  expect(mark.answerList).toEqual([
    { code: 1, value: 'A. 是', targetElement: 'P3.07_是否一致？' },
    { code: 2, value: '我的完整新理由', targetElement: 'P3.07_说明理由' },
  ]);
  expect(mark.operationList.map((op: { eventType: string }) => op.eventType)).toEqual([
    'START_PAGE',
    'CONTENT_EXPOSE',
    'SUBMIT_ATTEMPT',
    'SELECT_ANSWER',
    'TEXT_FOCUS',
    'TEXT_CHANGE',
    'TEXT_BLUR',
    'SUBMIT_ATTEMPT',
    'TASK_FINISH',
  ]);
  expect(mark.operationList[0].value.metadata.flow_context).toMatchObject({
    stepIndex: 2,
    pageId: 'page7',
  });
  expect(mark.operationList[2].value.metadata.missing_fields).toEqual(['choice', 'why']);
  expect(mark.operationList[3].value.metadata.source_instance_id).toBe('pick');
  expect(mark.operationList[6].value.value_after).toBe('我的完整新理由');
  expect(setup.flowContext.onComplete).toHaveBeenCalledTimes(1);
});

it('封面仅显示阅读倒计时，确认后按步骤推进，背景 5 秒后开放', async () => {
  vi.useFakeTimers();
  const setup = props(1);
  render(<InquirySession {...setup} options={{ timers: { task: 900 } }} />);
  expect(screen.getByText('第3个任务，限时15分钟')).toBeInTheDocument();
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.queryByText(/flow::/)).toBeNull();
  expect(screen.getByTestId('frame-next-button')).toBeDisabled();
  expect(screen.getByRole('checkbox')).toBeDisabled();
  act(() => {
    vi.advanceTimersByTime(40_000);
  });
  await act(async () => {
    next();
  });
  expect(send).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox'));
  await act(async () => {
    next();
  });
  const cover = send.mock.calls[0][0].mark;
  expect(cover.answerList).toMatchObject([{ value: '已确认' }]);
  expect(cover.operationList.map((op: { eventType: string }) => op.eventType)).toContain(
    'CHECKBOX_TOGGLE'
  );
  expect(screen.getByText('1/6')).toBeInTheDocument();
  expect(screen.getByTestId('frame-next-button')).toBeDisabled();
  act(() => {
    vi.advanceTimersByTime(5_000);
  });
  await act(async () => {
    next();
  });
  expect(screen.getByRole('textbox')).toBeInTheDocument();
  expect(setup.flowContext.updateModuleProgress.mock.calls).toEqual([['1'], ['2'], ['3']]);
});

it('刷新还原未失焦输入，保留原操作，同机切换考生后没有残留', async () => {
  const setup = props(7);
  const first = render(<InquirySession {...setup} />);
  fireEvent.click(screen.getByLabelText('A. 是'));
  fireEvent.focus(screen.getByRole('textbox'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '最后编辑的内容' } });
  fireEvent(window, new Event('pagehide'));
  first.unmount();
  const second = render(<InquirySession {...props(7, '002')} />);
  expect(screen.getByRole('textbox')).toHaveValue('');
  expect(screen.getByLabelText('A. 是')).not.toBeChecked();
  second.rerender(<InquirySession {...setup} />);
  expect(screen.getByRole('textbox')).toHaveValue('最后编辑的内容');
  expect(screen.getByLabelText('A. 是')).toBeChecked();
  await act(async () => {
    next();
  });
  const events = send.mock.calls[0][0].mark.operationList.map(
    (op: { eventType: string }) => op.eventType
  );
  expect(events.filter((e: string) => e === 'SELECT_ANSWER')).toHaveLength(1);
  expect(events.filter((e: string) => e === 'START_PAGE')).toHaveLength(1);
  second.unmount();
  render(<InquirySession {...setup} />);
  expect(screen.getByRole('textbox')).toHaveValue('');
});

it('超时收尾文字，按本页选答判缺，任务成功后交还 Flow', async () => {
  const setup = props(7);
  render(<InquirySession {...setup} />);
  fireEvent.focus(screen.getByRole('textbox'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '刚刚输入的文字' } });
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
  });
  const mark = send.mock.calls[0][0].mark;
  expect(mark.operationList.at(-1)).toMatchObject({
    eventType: 'TASK_FINISH',
    value: { metadata: { actor: 'system' } },
  });
  expect(mark.answerList).toMatchObject([{ value: '刚刚输入的文字' }]);
  expect(mark.operationList).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ eventType: 'TEXT_BLUR' }),
      expect.objectContaining({
        eventType: 'SUBMIT_ATTEMPT',
        value: expect.objectContaining({
          validation_status: 'timeout',
          metadata: expect.objectContaining({ actor: 'system', missing_fields: ['choice'] }),
        }),
      }),
    ])
  );
  expect(setup.flowContext.onTimeout).toHaveBeenCalledTimes(1);
});

it('断网失败保留作答，手动重试时使用更新后的全文', async () => {
  vi.useFakeTimers();
  const setup = props(3);
  send
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'));
  render(<InquirySession {...setup} />);
  const input = screen.getByRole('textbox');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '第一次输入的内容' } });
  await act(async () => {
    next();
    await vi.advanceTimersByTimeAsync(3100);
  });
  expect(send).toHaveBeenCalledTimes(3);
  expect(input).toHaveValue('第一次输入的内容');
  expect(setup.flowContext.updateModuleProgress).toHaveBeenLastCalledWith('3');
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: '第二次编辑的新内容' } });
  await act(async () => {
    fireEvent.click(screen.getByText('重试提交'));
  });
  expect(send.mock.calls[3][0].mark.answerList).toMatchObject([{ value: '第二次编辑的新内容' }]);
  expect(setup.flowContext.updateModuleProgress).toHaveBeenLastCalledWith('4');
});

it('只展示原图而不显示文件名，旧答案通过当前身份校验后回显', () => {
  existingLegacyOwner();
  const setup = props(7);
  localStorage.setItem('module.g8-drone-imaging.answers', '{}');
  localStorage.setItem('examNo', '001');
  localStorage.setItem('batchCode', 'batch');
  const restoreLegacy = vi.fn(() => ({ pick: 'B', reason: '考生自己的理由' }));
  const pages = declaration.pages.map(page => ({
    ...page,
    instances: page.instances.map(field =>
      field.content
        ? { ...field, content: { ...field.content, materials: ['assets/example.jpg'] } }
        : field
    ),
  }));
  render(
    <InquirySession
      {...setup}
      task={{
        ...setup.task,
        declaration: { ...declaration, pages },
        restoreLegacy,
        media: { 7: () => <img alt="参考图" /> },
      }}
    />
  );
  expect(restoreLegacy).toHaveBeenCalledWith('page7', 2);
  expect(screen.getByLabelText('B. 否')).toBeChecked();
  expect(screen.getByRole('textbox')).toHaveValue('考生自己的理由');
  expect(screen.getByAltText('参考图')).toBeInTheDocument();
  expect(screen.queryByText('assets/example.jpg')).toBeNull();
});

it('实验进行中申请翻页会等结果，承接读数但不带入前页次数和答案', async () => {
  vi.useFakeTimers();
  const setup = props(4);
  render(<InquirySession {...setup} />);
  await act(async () => {
    next();
  });
  expect(screen.getByRole('alert')).toHaveTextContent('请先完成一次实验操作');
  fireEvent.click(screen.getByText('开始测量'));
  await act(async () => {
    next();
    await vi.advanceTimersByTimeAsync(1999);
  });
  expect(send).not.toHaveBeenCalled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1);
  });
  expect(send).toHaveBeenCalledTimes(1);
  const mark = send.mock.calls[0][0].mark;
  expect(JSON.parse(mark.answerList[0].value)).toMatchObject([{ result: { result: 0 } }]);
  expect(
    mark.operationList.filter((op: { eventType: string }) => op.eventType === 'EXECUTE_EXP')
  ).toHaveLength(1);
  expect(screen.getByText('读数为零')).toBeInTheDocument();
  expect(screen.getByLabelText('实验台')).toHaveAttribute('data-run-count', '0');
  fireEvent.click(screen.getByLabelText('A. 是'));
  await act(async () => {
    next();
  });
  expect(send.mock.calls[1][0].mark.answerList).toEqual([
    { code: 1, targetElement: 'P3.05_是否一致？', value: 'A. 是' },
  ]);
  expect(screen.getByLabelText('A. 是')).not.toBeChecked();
});

it('实验中超时抢占手动翻页，取消回调并依据未完成的任务字段判缺', async () => {
  vi.useFakeTimers();
  const setup = props(4);
  render(<InquirySession {...setup} />);
  fireEvent.click(screen.getByText('开始测量'));
  await act(async () => {
    next();
    await vi.advanceTimersByTimeAsync(500);
  });
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000);
  });
  expect(send).toHaveBeenCalledTimes(1);
  const mark = send.mock.calls[0][0].mark;
  expect(mark.answerList).toEqual([]);
  expect(mark.operationList.map((op: { eventType: string }) => op.eventType)).toEqual([
    'START_PAGE',
    'CONTENT_EXPOSE',
    'TIMER_COMPLETE',
    'SUBMIT_ATTEMPT',
    'TASK_FINISH',
  ]);
  expect(mark.operationList[3].value.metadata.missing_fields).toEqual(['simulate']);
  expect(setup.flowContext.updateModuleProgress.mock.calls).toEqual([['4']]);
  expect(setup.flowContext.onTimeout).toHaveBeenCalledTimes(1);
});

it('禁止承接的实验在第六页重新开始，无操作时只提交选项', async () => {
  const setup = props(5);
  setup.task.experiment.carryObservation = false;
  setup.task.experiment.durationMs = 0;
  render(<InquirySession {...setup} />);
  fireEvent.click(screen.getByText('开始测量'));
  fireEvent.click(screen.getByLabelText('A. 是'));
  await act(async () => {
    next();
  });
  expect(send.mock.calls[0][0].mark.answerList).toMatchObject([
    { code: 1, value: 'A. 是' },
    { code: 2, targetElement: 'P3.05_实验历史' },
  ]);
  expect(screen.getByText('等待测量')).toBeInTheDocument();
  expect(screen.getByLabelText('实验台')).toHaveAttribute('data-run-count', '0');
  fireEvent.click(screen.getByLabelText('B. 否'));
  await act(async () => {
    next();
  });
  expect(send.mock.calls[1][0].mark.answerList).toEqual([
    { code: 1, targetElement: 'P3.06_是否一致？', value: 'B. 否' },
  ]);
});

it('超时提交失败后，重试仍使用到时的快照和自动判缺', async () => {
  vi.useFakeTimers();
  const setup = props(7);
  send
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'));
  render(<InquirySession {...setup} />);
  fireEvent.focus(screen.getByRole('textbox'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '文字' } });
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
    await vi.advanceTimersByTimeAsync(3100);
  });
  expect(setup.flowContext.onTimeout).not.toHaveBeenCalled();
  expect(screen.queryByRole('textbox')).toBeNull();
  await act(async () => {
    next();
  });
  expect(send).toHaveBeenCalledTimes(4);
  const mark = send.mock.calls[3][0].mark;
  expect(mark.answerList).toEqual([{ code: 1, targetElement: 'P3.07_说明理由', value: '文字' }]);
  expect(mark.operationList.at(-2).value).toMatchObject({
    validation_status: 'timeout',
    metadata: { actor: 'system', missing_fields: ['choice', 'why'] },
  });
  expect(setup.flowContext.onTimeout).toHaveBeenCalledTimes(1);
  expect(setup.flowContext.onComplete).not.toHaveBeenCalled();
});

it('手动请求成功与超时同时返回时只完成一次', async () => {
  const setup = props(7);
  let complete!: () => void;
  send.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        complete = () => resolve({ code: 200 });
      })
  );
  render(<InquirySession {...setup} />);
  fireEvent.click(screen.getByLabelText('A. 是'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '最后一行已经答完' } });
  await act(async () => {
    next();
  });
  expect(screen.getByRole('textbox')).toBeDisabled();
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
  });
  await act(async () => {
    complete();
  });
  expect(send).toHaveBeenCalledTimes(1);
  expect(setup.flowContext.onComplete).toHaveBeenCalledTimes(1);
  expect(setup.flowContext.onTimeout).not.toHaveBeenCalled();
});

it('恢复的无效实验参数不放行教程，不产生测量结果', async () => {
  existingLegacyOwner();
  const setup = props(4);
  localStorage.setItem('module.g8-drone-imaging.experimentHistory', '[]');
  localStorage.setItem('examNo', '001');
  localStorage.setItem('batchCode', 'batch');
  setup.task.experiment.canRun = params => params.height === 20;
  setup.task.experiment.parameters = [
    { id: 'height', initial: 0, label: '高度', unit: '厘米', values: [20], control: 'buttons' },
  ];
  const invalid = {
    params: { height: 0 },
    result: { result: 0 },
    timestamp: '2026-12-12',
    runIndex: 1,
    expRunId: 'invalid',
  };
  setup.task.restoreLegacy = () => ({
    lab: {
      params: { height: 0 },
      current: invalid,
      runs: [invalid],
      busy: false,
      resetCount: 0,
    },
  });
  render(<InquirySession {...setup} />);
  await act(async () => {
    next();
  });
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByLabelText('实验台')).toHaveAttribute('data-run-count', '0');
  expect(screen.getByText('等待测量')).toBeInTheDocument();
});

it('第 3 页手动请求在途时到时，成功后交回到时处理，不进入下一页', async () => {
  const setup = props(3);
  let complete!: () => void;
  send.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        complete = () => resolve({ code: 200 });
      })
  );
  render(<InquirySession {...setup} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '我已经写完整了' } });
  await act(async () => {
    next();
  });
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
  });
  await act(async () => {
    complete();
  });
  expect(send).toHaveBeenCalledTimes(1);
  expect(setup.flowContext.onTimeout).toHaveBeenCalledTimes(1);
  expect(setup.flowContext.onComplete).not.toHaveBeenCalled();
  expect(setup.flowContext.updateModuleProgress.mock.calls).toEqual([['3']]);
  expect(screen.queryByLabelText('实验台')).toBeNull();
});

it.each([4, 7])('第 %i 页超时失败后刷新只能重试，按原到时时间、答案和缺失字段提交', async page => {
  vi.useFakeTimers();
  const setup = props(page);
  send
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'));
  const first = render(<InquirySession {...setup} />);
  if (page === 7) {
    fireEvent.focus(screen.getByRole('textbox'));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '原文' } });
  } else {
    fireEvent.click(screen.getByText('开始测量'));
  }
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500);
  });
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
    await vi.advanceTimersByTimeAsync(3200);
  });
  const before = send.mock.calls[0][0].mark;
  expect(setup.flowContext.onTimeout).not.toHaveBeenCalled();
  fireEvent(window, new Event('pagehide'));
  first.unmount();

  // Confirm that retry does not recalculate the field gate against new settings.
  setup.task.minChars.reason = 1;
  const resumed = render(<InquirySession {...setup} />);
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.queryByRole('radio')).toBeNull();
  expect(screen.queryByLabelText('实验台')).toBeNull();
  expect(screen.queryByText(/flow::/)).toBeNull();
  expect(screen.getByTestId('frame-next-button')).toHaveTextContent('重试提交');
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  expect(send).toHaveBeenCalledTimes(3);
  await act(async () => {
    next();
  });
  expect(send).toHaveBeenCalledTimes(4);
  const after = send.mock.calls[3][0].mark;
  expect(after.beginTime).toBe(before.beginTime);
  expect(after.endTime).toBe(before.endTime);
  expect(after.answerList).toEqual(before.answerList);
  expect(after.operationList.slice(0, -3)).toEqual(before.operationList.slice(0, -3));
  expect(after.operationList.slice(-3).map((op: { time: string }) => op.time)).toEqual(
    before.operationList.slice(-3).map((op: { time: string }) => op.time)
  );
  expect(after.operationList.at(-2).value).toMatchObject({
    validation_status: 'timeout',
    metadata: { actor: 'system', missing_fields: page === 7 ? ['choice', 'why'] : ['simulate'] },
  });
  expect(setup.flowContext.onTimeout).toHaveBeenCalledTimes(1);
  expect(setup.flowContext.onComplete).not.toHaveBeenCalled();
  resumed.unmount();
  render(<InquirySession {...setup} />);
  expect(screen.queryByText('重试提交')).toBeNull();
});

it('非末页手动提交失败且已到时，重试走到时路径，不能重新作答', async () => {
  vi.useFakeTimers();
  const setup = props(3);
  send
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'))
    .mockRejectedValueOnce(new Error('offline'));
  render(<InquirySession {...setup} />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '完整的第一份答案' } });
  await act(async () => {
    next();
  });
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
    await vi.advanceTimersByTimeAsync(3200);
  });
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(setup.flowContext.onTimeout).not.toHaveBeenCalled();
  await act(async () => {
    next();
  });
  expect(send).toHaveBeenCalledTimes(4);
  expect(send.mock.calls[3][0].mark.operationList.at(-2).value.validation_status).toBe('timeout');
  expect(setup.flowContext.onTimeout).toHaveBeenCalledTimes(1);
  expect(setup.flowContext.updateModuleProgress.mock.calls).toEqual([['3']]);
});

it('旧模块凭据完整但操作没有页码时，合法测量不能计入本页次数', async () => {
  const setup = props(4);
  existingLegacyOwner();
  localStorage.setItem('module.g8-drone-imaging.experimentHistory', '[{}]');
  const unscoped = {
    params: {},
    result: { result: 0 },
    timestamp: '2026-12-12',
    expRunId: 'past',
    runIndex: 1,
  };
  const restoreLegacy = vi.fn(() => ({
    lab: {
      params: {},
      current: unscoped,
      runs: [unscoped],
      resetCount: 2,
      busy: false,
    },
  }));
  setup.task.restoreLegacy = restoreLegacy;
  render(<InquirySession {...setup} />);
  expect(restoreLegacy).toHaveBeenCalledWith('page4', 2);
  await act(async () => {
    next();
  });
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByLabelText('实验台')).toHaveAttribute('data-run-count', '0');
  await act(async () => {
    fireEvent.click(screen.getByText(/flow::/));
  });
  expect(send.mock.calls[0][0].mark.answerList).toEqual([]);
  expect(send.mock.calls[0][0].mark.operationList.at(-2).value.metadata.missing_fields).toEqual([
    'simulate',
  ]);
});
