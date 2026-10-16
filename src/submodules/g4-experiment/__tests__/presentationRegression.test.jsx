import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { G4Provider, useG4Context } from '../context/G4Context';
import SolutionDesignPage from '../pages/SolutionDesignPage';
import RouteAnalysisPage from '../pages/Page05_RouteAnalysis';

let context;
function Probe() {
  context = useG4Context();
  return null;
}
const renderPage = (Page, id) =>
  render(
    <G4Provider initialPageId={id}>
      <Page />
      <Probe />
    </G4Provider>
  );

function place(root, instanceId) {
  const board = root.querySelector(`[data-timeline-board="${instanceId}"]`);
  const item = board.querySelector('[data-timeline-item="task-1"]');
  const track = board.querySelector('[data-timeline-track="track_main"]');
  const y = Number.parseFloat(track.style.top) + 20;
  act(() => {
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 260, clientY: y });
    fireEvent.pointerUp(item, { pointerId: 1, clientX: 260, clientY: y });
  });
}

afterEach(() => vi.restoreAllMocks());

describe('approved G4 presentation preserves collection and independent answers', () => {
  it('switches views without unmounting either plan or emitting an extra trace event', () => {
    const ui = renderPage(SolutionDesignPage, 'user-solution-design');
    const root = ui.container;
    const one = root.querySelector('#inst_solution_one_time');
    act(() => {
      fireEvent.focus(one);
      fireEvent.change(one, { target: { value: '15' } });
      fireEvent.blur(one);
    });
    place(root, 'inst_solution_plan_one');
    const before = context.state.operations.length;
    fireEvent.click(ui.getByRole('tab', { name: '方案二', exact: true }));
    expect(context.state.operations).toHaveLength(before);
    expect(root.querySelector('#g4-plan-one')).toHaveAttribute('hidden');
    const two = root.querySelector('#inst_solution_two_time');
    act(() => {
      fireEvent.focus(two);
      fireEvent.change(two, { target: { value: '19' } });
      fireEvent.blur(two);
    });
    place(root, 'inst_solution_plan_two');
    fireEvent.click(ui.getByRole('tab', { name: '方案一', exact: true }));
    expect(root.querySelector('#inst_solution_one_time')).toBe(one);
    expect(one).toHaveValue('15');
    expect(two).toHaveValue('19');
    expect(context.state.solutions.solution1.tasks).toHaveLength(1);
    expect(context.state.solutions.solution2.tasks).toHaveLength(1);
    for (const id of ['inst_solution_plan_one', 'inst_solution_plan_two']) {
      const events = context.state.operations.filter(
        (op) =>
          op.value?.metadata?.source_instance_id === id &&
          ['DRAG_START', 'DRAG_END'].includes(op.eventType)
      );
      expect(events.map((op) => op.eventType)).toEqual(['DRAG_START', 'DRAG_END']);
      expect(events[1].value.drag_outcome).toBe('complete');
    }
  });

  it('replays the same route visually while retaining the existing SELECT_ANSWER chain and mileage', () => {
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }));
    const original = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = animate;
    try {
      const ui = renderPage(RouteAnalysisPage, 'route-analysis');
      const input = ui.getByLabelText('填写路线 route_1 的路程');
      act(() => {
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: '7.90' } });
        fireEvent.blur(input);
      });
      const before = context.state.operations.length;
      const button = ui.container.querySelector('[data-route-button="route_2"]');
      fireEvent.click(button);
      fireEvent.click(button);
      const events = context.state.operations.slice(before);
      expect(events.map((op) => op.eventType)).toEqual(['SELECT_ANSWER', 'SELECT_ANSWER']);
      expect(events.map((op) => op.value.value_before)).toEqual(['route_1', 'route_2']);
      expect(events.map((op) => op.value.value_after)).toEqual(['route_2', 'route_2']);
      expect(input).toHaveValue(7.9);
      expect(context.state.routeInputs.route1).toBe('7.90');
      expect(animate).toHaveBeenCalledTimes(3);
      expect(cancel).toHaveBeenCalledTimes(2);
      ui.unmount();
      expect(cancel).toHaveBeenCalledTimes(3);
    } finally {
      HTMLElement.prototype.animate = original;
    }
  });
});
