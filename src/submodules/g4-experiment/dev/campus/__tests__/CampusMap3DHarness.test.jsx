import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CampusMap3DHarness from '../CampusMap3DHarness';
import { CAMPUS_NODES } from '../campusData';
import { availableNodeIds } from '../campus3dGeometry';

vi.mock('../CampusMap3DCanvas', () => ({
  default: ({ traversal, movement, onVisit }) => {
    const moving = movement?.active === true;
    const available = availableNodeIds(traversal.currentId);
    return (
      <div
        data-testid="campus-scene"
        data-mock-highlight-count={traversal.edgeKeys.length}
        data-mock-movement={moving ? `${movement.from}->${movement.to}` : 'idle'}
      >
        {CAMPUS_NODES.map(node => (
          <button
            key={node.id}
            data-mock-campus-node={node.id}
            disabled={moving || !available.includes(node.id)}
            onClick={() => onVisit(node.id)}
          >{node.name}</button>
        ))}
      </div>
    );
  },
}));

const root = () => document.querySelector('[data-campus-3d]');
const visit = id => fireEvent.click(document.querySelector(`[data-mock-campus-node="${id}"]`));
const settle = () => act(() => vi.advanceTimersByTime(2000));

describe('CampusMap3DHarness', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('starts at the gate with only teaching and gym clickable', () => {
    render(<CampusMap3DHarness />);
    expect(root().dataset.currentNode).toBe('gate');
    expect(root().dataset.highlightCount).toBe('0');
    expect(document.querySelector('[data-mock-campus-node="teaching"]')).toBeEnabled();
    expect(document.querySelector('[data-mock-campus-node="gym"]')).toBeEnabled();
    ['playground', 'cafeteria', 'library', 'lab'].forEach(id => {
      expect(document.querySelector(`[data-mock-campus-node="${id}"]`)).toBeDisabled();
    });
  });

  it('reveals the road immediately but moves only after the three-runner animation', () => {
    render(<CampusMap3DHarness />);
    visit('teaching');
    expect(root().dataset.currentNode).toBe('gate');
    expect(root().dataset.highlightCount).toBe('1');
    expect(root().dataset.journey).toBeUndefined();
    expect(root().dataset.campusJourney).toBe('running');
    expect(screen.getByTestId('campus-scene').dataset.mockMovement).toBe('gate->teaching');
    expect(screen.getByRole('button', { name: '重新出发' })).toBeDisabled();
    expect(document.querySelector('[data-mock-campus-node="gym"]')).toBeDisabled();
    expect(screen.getByText(/三人小队正在从校门口跑向教学楼/)).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1399));
    expect(root().dataset.currentNode).toBe('gate');
    act(() => vi.advanceTimersByTime(1));
    expect(root().dataset.currentNode).toBe('teaching');
    expect(root().dataset.campusJourney).toBe('idle');
    expect(screen.getByRole('button', { name: '重新出发' })).toBeEnabled();
  });

  it('supports the teaching-library-lab path after each movement completes', () => {
    render(<CampusMap3DHarness />);
    visit('teaching'); settle();
    visit('library'); settle();
    visit('lab'); settle();
    expect(root().dataset.currentNode).toBe('lab');
    expect(root().dataset.highlightCount).toBe('3');
    expect(screen.getByText(/小队已到达实验楼/)).toBeInTheDocument();
  });

  it('supports the gym-playground-cafeteria branch and backtracking without duplicates', () => {
    render(<CampusMap3DHarness />);
    visit('gym'); settle();
    visit('playground'); settle();
    visit('cafeteria'); settle();
    visit('playground'); settle();
    visit('gym'); settle();
    expect(root().dataset.highlightCount).toBe('3');
    expect(screen.getByTestId('campus-path-accessible').textContent).toContain('校门口体育馆操场食堂操场体育馆');
  });

  it('resets to the gate and clears the team and highlighted segments', () => {
    render(<CampusMap3DHarness />);
    visit('teaching'); settle();
    visit('lab'); settle();
    fireEvent.click(screen.getByRole('button', { name: '重新出发' }));
    expect(root().dataset.currentNode).toBe('gate');
    expect(root().dataset.highlightCount).toBe('0');
    expect(screen.getByTestId('campus-scene').dataset.mockMovement).toBe('idle');
  });

  it('skips continuous movement when reduced motion is preferred', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<CampusMap3DHarness />);
    visit('teaching');
    expect(root().dataset.currentNode).toBe('teaching');
    expect(root().dataset.campusJourney).toBe('idle');
    expect(root().dataset.highlightCount).toBe('1');
  });

  it('provides camera controls and the independent-preview notice', () => {
    render(<CampusMap3DHarness />);
    const slider = screen.getByRole('slider', { name: '调整校园沙盘俯视角度' });
    fireEvent.change(slider, { target: { value: '68' } });
    fireEvent.click(screen.getByRole('button', { name: '右转 ↷' }));
    fireEvent.click(screen.getByRole('button', { name: '↶ 左转' }));
    fireEvent.click(screen.getByRole('button', { name: '复位' }));
    expect(slider).toHaveValue('38');
    expect(screen.getByText('独立预览').parentElement.textContent).toContain('不发送提交');
  });
});
