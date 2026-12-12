import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import HeightController from '../HeightController';
import styles from '../HeightController.module.css';
import { HEIGHT_LEVELS } from '../../constants/windSpeedData';
import type { HeightLevel } from '../../types';
import {
  draftFor,
  events,
  higher,
  next,
  openLab,
  panel,
  send,
  start,
  tick,
} from '../../__tests__/testUtils.jsx';

const button = (height: number) =>
  screen.getByRole('button', { name: new RegExp('^' + height + '\\s*cm') });
const keypad = () => screen.getByRole('group', { name: '观测高度' });
const value = () => within(keypad()).getByRole('status', { name: '观测高度' });
function mount(currentHeight: HeightLevel = 50, disabled = false) {
  const change = vi.fn();
  const view = render(
    <HeightController currentHeight={currentHeight} onHeightChange={change} disabled={disabled} />
  );
  return { ...view, change };
}

it('仅展示有效的20、50、100厘米三个高度', () => {
  mount();
  expect(screen.getAllByRole('button')).toHaveLength(3);
  for (const h of [20, 50, 100]) expect(button(h)).toBeEnabled();
});
it('显示测量高度控制标题与调节说明', () => {
  mount();
  expect(screen.getByRole('heading', { name: '测量高度控制' })).toBeInTheDocument();
  expect(screen.getByText('选择风速测量高度')).toBeVisible();
});
it('当前档位有唯一激活标识，其他档无勾选', () => {
  const { container } = mount(20);
  expect(button(20)).toHaveClass(styles.active);
  expect(button(50)).not.toHaveClass(styles.active);
  expect(container.querySelectorAll('.' + styles.active)).toHaveLength(1);
  expect(button(20)).toHaveAccessibleName(/✓/);
});
it('点击其他高度仅发出一次目标值', async () => {
  const h = mount();
  await userEvent.click(button(100));
  expect(h.change).toHaveBeenCalledExactlyOnceWith(100);
});
it('当前高度不触发重复变更', () => {
  const h = mount();
  fireEvent.click(button(50));
  expect(h.change).not.toHaveBeenCalled();
});
it('Tab移动后按回车选择对应高度', async () => {
  const user = userEvent.setup();
  const h = mount();
  await user.tab();
  expect(button(20)).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(h.change).toHaveBeenCalledExactlyOnceWith(20);
});
it('空格激活指定原生按钮', async () => {
  const user = userEvent.setup();
  const h = mount();
  button(100).focus();
  await user.keyboard(' ');
  expect(h.change).toHaveBeenCalledExactlyOnceWith(100);
});
it('正式步进器可用键盘分别向上和向下调档，遵守首尾边界', async () => {
  const user = userEvent.setup();
  await openLab();
  const up = screen.getByRole('button', { name: '增加观测高度' });
  const down = screen.getByRole('button', { name: '减少观测高度' });
  expect(down).toBeDisabled();
  up.focus();
  await user.keyboard('{Enter}{Enter}{Enter}');
  expect(value()).toHaveTextContent('100 厘米');
  expect(up).toBeDisabled();
  down.focus();
  await user.keyboard(' ');
  expect(value()).toHaveTextContent('50 厘米');
  await user.keyboard('{Enter}');
  expect(value()).toHaveTextContent('20 厘米');
  expect(down).toBeDisabled();
});
it('禁用后替换操作提示为锁定说明', () => {
  mount(50, true);
  expect(screen.getByText('当前实验锁定高度')).toBeVisible();
  expect(screen.queryByText('选择风速测量高度')).toBeNull();
  expect(button(50)).toHaveTextContent('🔒');
});
it('禁用时所有高度按钮均锁定', () => {
  mount(50, true);
  for (const element of screen.getAllByRole('button')) {
    expect(element).toBeDisabled();
    expect(element).toHaveClass(styles.disabled);
  }
});
it('点击锁定高度不回调', () => {
  const h = mount(50, true);
  fireEvent.click(button(100));
  expect(h.change).not.toHaveBeenCalled();
});
it('禁用的按钮不进入Tab序列', async () => {
  const user = userEvent.setup();
  render(
    <>
      <button>前</button>
      <HeightController disabled currentHeight={50} onHeightChange={vi.fn()} />
      <button>后</button>
    </>
  );
  screen.getByText('前').focus();
  await user.tab();
  expect(screen.getByText('后')).toHaveFocus();
});
it('正式高度控件按组可发现，两个方向均有独立名称和可操作状态', async () => {
  await openLab();
  expect(within(keypad()).getByRole('button', { name: '减少观测高度' })).toBeDisabled();
  expect(within(keypad()).getByRole('button', { name: '增加观测高度' })).toBeEnabled();
});
it('屏幕阅读器可读当前测量位置和单位', async () => {
  await openLab();
  higher();
  higher();
  expect(value()).toHaveAccessibleName('观测高度');
  expect(value()).toHaveTextContent('50 厘米');
});
it('每次调高由同一输出区域公告新值', async () => {
  await openLab();
  const live = value();
  higher();
  expect(live).toHaveTextContent('20 厘米');
  higher();
  expect(value()).toBe(live);
  expect(live).toHaveTextContent('50 厘米');
});
it('参数组归属双区风速测量区域', async () => {
  await openLab();
  expect(within(panel()).getByRole('group', { name: '观测高度' })).toBe(keypad());
  expect(keypad().querySelector('output')).toBe(value());
});
it('高对比偏好下启用、选中、锁定三态有独立文字或符号', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const h = mount();
  expect(button(50)).toHaveTextContent('✓');
  expect(button(20)).not.toHaveTextContent('✓');
  h.rerender(<HeightController disabled currentHeight={50} onHeightChange={h.change} />);
  expect(button(50)).toHaveTextContent('🔒');
  expect(screen.getByText('（实验期间锁定）')).toBeVisible();
});
it('高度条与实际档位成比例', () => {
  const { container } = mount();
  const bars = container.querySelectorAll<HTMLElement>('.' + styles.heightBar);
  expect(Array.from(bars, (bar) => bar.style.height)).toEqual(['12px', '30px', '60px']);
});
it('指针经过可操作按钮不会误触发切换，操作提示仍可见', async () => {
  const h = mount();
  await userEvent.hover(button(100));
  expect(screen.getByText('点击不同高度进行切换')).toBeVisible();
  expect(h.change).not.toHaveBeenCalled();
});
it('焦点按顺序到达每个可操作档位，反向Tab可返回', async () => {
  const user = userEvent.setup();
  mount();
  await user.tab();
  await user.tab();
  expect(button(50)).toHaveFocus();
  await user.tab({ shift: true });
  expect(button(20)).toHaveFocus();
});
it('外部更新后勾选标识跟随当前值移动', () => {
  const h = mount();
  h.rerender(<HeightController currentHeight={100} onHeightChange={h.change} />);
  expect(button(100)).toHaveTextContent('✓');
  expect(button(50)).not.toHaveTextContent('✓');
});
it('无效恢复值回到未设置，不能测量或过教程', async () => {
  draftFor(4).save({ tutorialWind: { params: { height: 70 }, runs: [] } }, []);
  await openLab();
  expect(value()).toHaveTextContent('0 厘米');
  expect(screen.getByRole('button', { name: '开始' })).toBeDisabled();
  await next();
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toBeVisible();
});
it('禁用时即使回调不可用，点击不会执行处理器', () => {
  const callback = vi.fn(() => {
    throw new Error('unavailable');
  });
  render(<HeightController currentHeight={20} onHeightChange={callback} disabled />);
  fireEvent.click(button(100));
  expect(callback).not.toHaveBeenCalled();
});
it('空档位列表不生成可点击的伪档位', () => {
  const original = HEIGHT_LEVELS.splice(0);
  try {
    mount();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByRole('heading')).toHaveTextContent('测量高度控制');
  } finally {
    HEIGHT_LEVELS.push(...original);
  }
});
it('卸载后旧节点不再触发变化', () => {
  const h = mount();
  const old = button(20);
  h.unmount();
  fireEvent.click(old);
  expect(h.change).not.toHaveBeenCalled();
});
it('模块样式将容器、按钮和选中态区分开', () => {
  const h = mount();
  expect(h.container.firstElementChild).toHaveClass(styles.container);
  expect(button(50)).toHaveClass(styles.heightButton, styles.active);
});
it('当前档和非当前档的高度条使用不同配色', () => {
  mount();
  const bar = (height: number) => button(height).querySelector<HTMLElement>('.' + styles.heightBar)!;
  expect(bar(50).getAttribute('style')).toContain('rgb(59, 130, 246)');
  expect(bar(20).getAttribute('style')).toContain('rgb(203, 213, 225)');
});
it('生产步进器位于光伏主题作用域内', async () => {
  await openLab();
  const root = keypad().closest<HTMLElement>('[style*="--inquiry-accent"]');
  expect(root?.style.getPropertyValue('--inquiry-accent')).toBe('#14697a');
});
it('相同参数重新渲染复用全部按钮并保留当前焦点', () => {
  const h = mount();
  const first = button(20);
  first.focus();
  h.rerender(<HeightController currentHeight={50} onHeightChange={h.change} />);
  expect(button(20)).toBe(first);
  expect(first).toHaveFocus();
  expect(h.change).not.toHaveBeenCalled();
});
it('快速连点只产生三次有效调高，达到上界后不重复计数', async () => {
  vi.useFakeTimers();
  await openLab();
  for (let n = 0; n < 6; n++) higher();
  start();
  tick(2000);
  await next();
  expect(events('SET_EXP_PARAM')).toHaveLength(3);
  expect(events('EXECUTE_EXP')).toHaveLength(1);
});
