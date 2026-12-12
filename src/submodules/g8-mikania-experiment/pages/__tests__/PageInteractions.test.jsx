import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, beforeEach, describe, expect, it } from 'vitest';
import { AssessmentPageFrame } from '@shared/ui/PageFrame';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { getSubPageNumByPageId, QUESTION_TEXT_MAP } from '../../mapping';
import Page00Notice from '../Page00_Notice.jsx';
import Page02StepQ1 from '../Page02_Step_Q1.jsx';
import Page04Q2Data from '../Page04_Q2_Data.jsx';
import Page05Q3Trend from '../Page05_Q3_Trend.jsx';
import Page06Q4Conc from '../Page06_Q4_Conc.jsx';

let context;
vi.mock('../../Component', () => ({
  useMikaniaExperiment: () => context,
}));

beforeEach(() => {
  context = {
    state: {
      noticeCountdown: 0,
      noticeConfirmed: false,
      answers: {},
      experimentState: { concentration: '0mg/ml', days: 4, currentResult: null, history: [] },
    },
    setAnswer: vi.fn(),
    setExperimentState: vi.fn(),
    tickNoticeCountdown: vi.fn(),
    confirmNotice: vi.fn(),
    logOperation: vi.fn(),
    validateCurrentPage: vi.fn(() => true),
    getCurrentMissingFields: vi.fn(() => []),
  };
});

function renderPage(pageId, children, missing = [], pending = false) {
  const pageNumber = encodeCompositePageNum(1, getSubPageNumByPageId(pageId));
  context.targetPrefix = `P${pageNumber}_`;
  context.validateCurrentPage.mockReturnValue(!missing.length);
  context.getCurrentMissingFields.mockReturnValue(missing);
  const proceed = vi.fn();
  const submitImpl = vi.fn(() =>
    pending ? new Promise(() => {}) : Promise.resolve({ code: 200 })
  );
  render(
    <AssessmentPageFrame
      pageId={pageId}
      pageMeta={{ pageId, pageNumber, pageDesc: '薇甘菊实验' }}
      nextLabel={pageId === 'page_06_q4_conc' ? '提交' : '下一页'}
      nextButtonProps={{ 'data-testid': 'frame-next-button' }}
      showTimer={false}
      showNavigation={false}
      submission={{
        answers: [],
        operations: [],
        userContext: { batchCode: 'test', examNo: 'test' },
        submitImpl,
      }}
      onNext={({ defaultSubmit }) => {
        if (context.validateCurrentPage()) return defaultSubmit();
        screen.getByTestId('next-button').click();
        return false;
      }}
      onProceed={proceed}
    >
      {children}
    </AssessmentPageFrame>
  );
  return { proceed, submitImpl };
}

function expectBlocked({ submitImpl, proceed }, missing) {
  expect(context.logOperation).toHaveBeenCalledWith(
    expect.objectContaining({
      eventType: 'click_blocked',
      value: JSON.stringify({ reason: 'validation_failed', missing }),
    })
  );
  expect(submitImpl).not.toHaveBeenCalled();
  expect(proceed).not.toHaveBeenCalled();
}

describe('Page00_Notice', () => {
  it('blocks checkbox before countdown ends', () => {
    context.state.noticeCountdown = 5;
    renderPage('page_00_notice', <Page00Notice />);
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });

  it('enables checkbox after countdown and records confirmation', async () => {
    renderPage('page_00_notice', <Page00Notice />);
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).not.toBeDisabled();
    await userEvent.click(checkbox);
    expect(context.confirmNotice).toHaveBeenCalledWith(true);
    expect(context.logOperation).toHaveBeenCalledWith(
      expect.objectContaining({
        targetElement: 'P1.01_注意事项确认',
        eventType: 'checkbox_check',
        value: 'checked',
      })
    );
  });
});

describe('Page02_Step_Q1', () => {
  it('blocks next when validation fails and shows error hint', async () => {
    const missing = ['Q1_控制变量原因'];
    const frame = renderPage('page_02_step_q1', <Page02StepQ1 />, missing);
    await userEvent.click(screen.getByRole('button', { name: '下一页' }));
    expect(await screen.findByText('请输入至少5个字符的回答')).toBeInTheDocument();
    expectBlocked(frame, missing);
  });

  it('submits and clears error when validation passes', async () => {
    const { proceed } = renderPage('page_02_step_q1', <Page02StepQ1 />, ['Q1_控制变量原因']);
    const next = screen.getByRole('button', { name: '下一页' });
    await userEvent.click(next);
    await userEvent.type(screen.getByRole('textbox'), '有效答案文本');
    expect(screen.queryByTestId('error-message')).toBeNull();
    context.validateCurrentPage.mockReturnValue(true);
    await userEvent.click(next);
    await waitFor(() => expect(proceed).toHaveBeenCalledOnce());
  });

  it('disables next button while submitting', async () => {
    renderPage('page_02_step_q1', <Page02StepQ1 />, [], true);
    await userEvent.click(screen.getByRole('button', { name: '下一页' }));
    expect(await screen.findByRole('button', { name: '提交中...' })).toBeDisabled();
  });
});

describe.each([
  ['Page04_Q2_Data', 'page_04_q2_data', Page04Q2Data, 'Q2_抑制作用浓度', /5mg\/ml/, 'Q2'],
  ['Page05_Q3_Trend', 'page_05_q3_trend', Page05Q3Trend, 'Q3_发芽率趋势', /逐渐降低/, 'Q3'],
])('%s', (_, id, Page, key, choice, question) => {
  it('blocks navigation when option missing and shows hint', async () => {
    const frame = renderPage(id, <Page />, [key]);
    expect(screen.getByText(QUESTION_TEXT_MAP[question].split('：')[1])).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '下一页' }));
    expect(await screen.findByText('请选择一个选项')).toBeInTheDocument();
    expectBlocked(frame, [key]);
  });

  it('records choice change and proceeds on valid state', async () => {
    const { proceed } = renderPage(id, <Page />);
    await userEvent.click(screen.getByRole('button', { name: choice }));
    expect(context.setAnswer).toHaveBeenCalledWith(key, 'B');
    expect(context.logOperation).toHaveBeenCalledWith(
      expect.objectContaining({
        targetElement: context.targetPrefix + key,
        eventType: 'radio_select',
        value: 'B',
      })
    );
    await userEvent.click(screen.getByRole('button', { name: '下一页' }));
    await waitFor(() => expect(proceed).toHaveBeenCalledOnce());
  });
});

describe('Page06_Q4_Conc', () => {
  it('surfacing both errors and blocking submit when answers missing', async () => {
    const missing = ['Q4a_菟丝子有效性', 'Q4b_结论理由'];
    const frame = renderPage('page_06_q4_conc', <Page06Q4Conc />, missing);
    await userEvent.click(screen.getByRole('button', { name: '提交' }));
    expect(await screen.findByText('请选择是或否')).toBeInTheDocument();
    expect(await screen.findByText('请输入至少10个字符的理由')).toBeInTheDocument();
    expectBlocked(frame, missing);
  });

  it('propagates value changes and submits when valid', async () => {
    const { proceed } = renderPage('page_06_q4_conc', <Page06Q4Conc />);
    await userEvent.click(screen.getByRole('button', { name: /^是$/ }));
    await userEvent.type(screen.getByRole('textbox'), '充足且合理的结论文本');
    expect(context.setAnswer).toHaveBeenCalledWith('Q4a_菟丝子有效性', '是');
    expect(context.setAnswer).toHaveBeenCalledWith('Q4b_结论理由', '充足且合理的结论文本');
    await userEvent.click(screen.getByRole('button', { name: '提交' }));
    await waitFor(() => expect(proceed).toHaveBeenCalledOnce());
  });

  it('disables submit while submitting', async () => {
    renderPage('page_06_q4_conc', <Page06Q4Conc />, [], true);
    await userEvent.click(screen.getByRole('button', { name: '提交' }));
    expect(await screen.findByRole('button', { name: '提交中...' })).toBeDisabled();
  });
});
