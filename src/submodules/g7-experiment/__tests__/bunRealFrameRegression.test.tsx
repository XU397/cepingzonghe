import '@testing-library/jest-dom';
import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import G7BunExperiment from '../Component';
import AppContext from '@/context/AppContext.jsx';
import '../pages/Page01Notice';

/**
 * HCI-CP-07 修复轮真实链路回归（C7R1/C7R4/C7R5，形态承接审查探针
 * reviewRealFrame：真实 Frame + 真实 usePageSubmission + mock 最底层
 * apiService.submitPageMarkData——mark 含 P 前缀/生命周期补齐等管线
 * 真实行为）。
 */

const api = vi.hoisted(() => ({ submit: vi.fn(async () => ({ code: 200 })) }));
vi.mock('@shared/services/apiService.js', async importOriginal => ({
  ...(await importOriginal<any>()),
  submitPageMarkData: api.submit,
}));

const userContext = {
  user: { examNo: 'CP07R-E', batchCode: 'CP07R-B' },
  session: { isAuthenticated: true },
  helpers: {},
} as any;

async function load(page: string, flow: Record<string, unknown> = {}) {
  if (page === 'Page_01_Precautions') vi.useFakeTimers();
  render(
    <AppContext.Provider value={{ shouldHideTimer: false } as any}>
      <G7BunExperiment
        userContext={userContext}
        initialPageId={page}
        flowContext={{ flowId: 'cp07r-flow', submoduleId: 'g7-experiment', stepIndex: 0, ...flow } as any}
        options={{ timers: { task: 2400 } } as any}
      />
    </AppContext.Provider>
  );
  for (
    let i = 0;
    i < 30 && !screen.queryByTestId(page === 'Page_01_Precautions' ? 'notice-acknowledge-checkbox' : 'frame-next-button');
    i += 1
  ) {
    await act(async () => {
      if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(20);
      else await new Promise(resolve => setTimeout(resolve, 20));
    });
  }
}

async function advanceSeconds(count: number) {
  for (let i = 0; i < count; i += 1) {
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
  }
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  api.submit.mockClear();
});

describe('C7R1 注意事项满足条件后可推进（真实链路）', () => {
  it('10s 倒计时+勾选+下一步 → 恰 1 次提交 + 双答案（映射+P 前缀）+ 导航', async () => {
    await load('Page_01_Precautions');
    // 倒计时未完成：勾选被阻断
    const checkboxEarly = screen.getByTestId('notice-acknowledge-checkbox') as HTMLInputElement;
    expect(checkboxEarly).toBeDisabled();

    await advanceSeconds(10);
    const checkbox = screen.getByTestId('notice-acknowledge-checkbox') as HTMLInputElement;
    expect(checkbox).not.toBeDisabled();
    await act(async () => {
      fireEvent.click(checkbox);
    });
    expect(checkbox).toBeChecked();

    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    expect(api.submit).toHaveBeenCalledTimes(1);
    const payload = api.submit.mock.calls[0][0] as any;
    const mark = payload.mark;
    // 双答案走映射（code 1+2）且带 P 页码前缀（frame 管线）
    expect(mark.answerList).toEqual([
      { code: 1, targetElement: 'P1.01_确认：已阅读并同意注意事项？', value: 'A. 已阅读并同意' },
      { code: 2, targetElement: 'P1.01_阅读注意事项所用时长（秒）', value: '10' },
    ]);
    // 页码=1.01（无 Flow 第一段恒 1）
    expect(mark.pageNumber).toBe('1.01');
  });
});

describe('C7R5 注意事项超时自动提交（Base 事件集等价）', () => {
  it('40s 未确认 → 恰 1 次超时提交：计时事件+auto_submit+占位答案（旧形态）', async () => {
    await load('Page_01_Precautions');
    await advanceSeconds(40);

    expect(api.submit).toHaveBeenCalledTimes(1);
    const payload = api.submit.mock.calls[0][0] as any;
    const mark = payload.mark;
    // 操作集=Base 事件集（page_enter/timer_start/timer_complete/
    // auto_submit/page_exit 生命周期+计时事件齐全）
    const eventTypes = mark.operationList.map((op: any) => op.eventType);
    expect(eventTypes).toContain('page_enter');
    expect(eventTypes).toContain('timer_start');
    expect(eventTypes).toContain('timer_complete');
    expect(eventTypes).toContain('auto_submit');
    expect(eventTypes).toContain('page_exit');
    // 占位答案=旧超时形态（原键+P 前缀+code 重排）
    expect(mark.answerList).toEqual([
      { code: 1, targetElement: 'P1.01_确认：已阅读并同意注意事项？', value: '超时未确认' },
      { code: 2, targetElement: 'P1.01_阅读时长', value: '10' },
    ]);
    expect(mark.pageNumber).toBe('1.01');
  });
});

describe('C7R4 无 Flow 提交页码与事件前缀同源一致（真实链路）', () => {
  it('flowContext=null：Page_15 提交页码=1.10，mark 内前缀一致', async () => {
    render(
      <AppContext.Provider value={{ shouldHideTimer: false } as any}>
        <G7BunExperiment
          userContext={userContext}
          initialPageId="Page_15_Simulation_Question_1"
          flowContext={null}
          options={{ timers: { task: 2400 } } as any}
        />
      </AppContext.Provider>
    );
    for (let i = 0; i < 30 && !screen.queryByTestId('frame-next-button'); i += 1) {
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 20));
      });
    }
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /25°C/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    expect(api.submit).toHaveBeenCalledTimes(1);
    const mark = (api.submit.mock.calls[0][0] as any).mark;
    expect(mark.pageNumber).toBe('1.10');
    const startPage = mark.operationList.find((op: any) => op.eventType === 'START_PAGE');
    const submitAttempt = mark.operationList.find((op: any) => op.eventType === 'SUBMIT_ATTEMPT');
    expect(String(startPage?.targetElement)).toMatch(/^P1\.10_page$/);
    expect(String(submitAttempt?.targetElement)).toMatch(/^P1\.10_next_button$/);
    // 答案映射文本+P 前缀（真实提交经 frame 管线归一：code 重排
    // index+1——与 Base 真实链路一致；markOverride 层的 code 20/21 由
    // fixtures 语义断言覆盖，两层各自如实）
    expect(mark.answerList).toEqual([
      { code: 1, targetElement: 'P1.10_问题1：发酵3小时后体积最大对应的温度', value: '25°C' },
    ]);
  });
});
