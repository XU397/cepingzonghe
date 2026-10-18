import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installTimelineGeometry } from './timelineGeometry';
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
  const item = root.querySelector('[data-timeline-item="task-1"]');
  const track = board.querySelector('[data-timeline-track="track_main"]');
  const y = board.getBoundingClientRect().top + Number.parseFloat(track.style.top) + 20;
  act(() => {
    fireEvent.pointerDown(item, { pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.pointerMove(item, { pointerId: 1, clientX: 260, clientY: y });
    fireEvent.pointerUp(item, { pointerId: 1, clientX: 260, clientY: y });
  });
}

afterEach(() => vi.restoreAllMocks());
beforeEach(() => installTimelineGeometry(vi));

describe('approved G4 presentation preserves collection and independent answers', () => {
  it('shows both independent plans together without view-switch trace events', () => {
    const ui = renderPage(SolutionDesignPage, 'user-solution-design');
    const root = ui.container;
    const one = root.querySelector('#inst_solution_one_time');
    act(() => {
      fireEvent.focus(one);
      fireEvent.change(one, { target: { value: '15' } });
      fireEvent.blur(one);
    });
    place(root, 'inst_solution_plan_one');
    expect(root.querySelectorAll('[data-timeline-item]')).toHaveLength(5);
    expect(root.querySelectorAll('[data-timeline-common-palette]')).toHaveLength(1);
    expect(ui.queryByRole('tablist')).toBeNull();
    expect(root.querySelector('#g4-plan-one')).not.toHaveAttribute('hidden');
    expect(root.querySelector('#g4-plan-two')).not.toHaveAttribute('hidden');
    const two = root.querySelector('#inst_solution_two_time');
    act(() => {
      fireEvent.focus(two);
      fireEvent.change(two, { target: { value: '19' } });
      fireEvent.blur(two);
    });
    place(root, 'inst_solution_plan_two');
    expect(root.querySelector('#inst_solution_one_time')).toBe(one);
    expect(one).toHaveValue('15');
    expect(two).toHaveValue('19');
    expect(context.state.solutions.solution1.tasks).toHaveLength(1);
    expect(context.state.solutions.solution2.tasks).toHaveLength(1);
    const starts = context.state.operations.filter(op => op.eventType === 'DRAG_START');
    const ends = context.state.operations.filter(op => op.eventType === 'DRAG_END');
    expect(starts.map(op => op.value.metadata.source_instance_id)).toEqual([
      'inst_solution_plan_one',
      'inst_solution_plan_one',
    ]);
    expect(ends.map(op => op.value.target_instance_id)).toEqual([
      'inst_solution_plan_one',
      'inst_solution_plan_two',
    ]);
    expect(ends.map(op => op.value.drag_id)).toEqual(starts.map(op => op.value.drag_id));
  });

  it('previews the same snapped placement it submits, without recording movement frames', () => {
    const ui = renderPage(SolutionDesignPage, 'user-solution-design');
    const root = ui.container;
    const board = root.querySelector('[data-timeline-board="inst_solution_plan_one"]');
    const item = root.querySelector('[data-timeline-item="task-1"]');
    const track = board.querySelector('[data-timeline-track="track_main"]');
    const y = board.getBoundingClientRect().top + Number.parseFloat(track.style.top) + 30;
    const before = context.state.operations.length;
    act(() => fireEvent.pointerDown(item, { pointerId: 4, clientX: 60, clientY: 30 }));
    act(() => {
      for (let x = 200; x <= 247; x++)
        fireEvent.pointerMove(item, { pointerId: 4, clientX: x, clientY: y });
    });
    const previewLeft = board.querySelector('[data-timeline-preview]').style.left;
    expect(context.state.operations.slice(before).map(op => op.eventType)).toEqual(['DRAG_START']);
    act(() => fireEvent.pointerUp(item, { pointerId: 4, clientX: 247, clientY: y }));
    const placed = board.querySelector('[data-timeline-placement]');
    expect(placed.style.left).toBe(previewLeft);
    expect(context.state.solutions.solution1.tasks[0]).toMatchObject({
      itemId: 'task-1',
      trackId: 'track_main',
      startMinute: 5,
      durationMinutes: 1,
    });
    expect(board.querySelector('[data-timeline-preview]')).toBeNull();
    const events = context.state.operations.slice(before);
    expect(events.map(op => op.eventType)).toEqual(['DRAG_START', 'DRAG_END']);
    expect(events[0].value.drag_id).toBe(events[1].value.drag_id);
    act(() => {
      fireEvent.pointerDown(placed, { pointerId: 5, clientX: 260, clientY: y });
      fireEvent.pointerUp(placed, { pointerId: 5, clientX: 260, clientY: 30 });
    });
    expect(context.state.solutions.solution1.tasks).toHaveLength(0);
    expect(context.state.operations.at(-1).value.drag_outcome).toBe('complete');
  });

  it('replays the same route visually while retaining the existing SELECT_ANSWER chain and mileage', () => {
    const frames = new Map();
    let nextFrame = 1;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      const id = nextFrame++;
      frames.set(id, callback);
      return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => frames.delete(id));
    const advance = now =>
      act(() => {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach(callback => callback(now));
      });
    const ui = renderPage(RouteAnalysisPage, 'route-analysis');
    const input = ui.getByLabelText('填写路线 route_1 的路程');
    const car = ui.container.querySelector('[data-route-car]');
    const initial = car.getAttribute('transform');
    advance(100);
    advance(200);
    expect(car.getAttribute('transform')).not.toBe(initial);
    act(() => {
      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: '7.90' } });
      fireEvent.blur(input);
    });
    const before = context.state.operations.length;
    const button = ui.container.querySelector('[data-route-button="route_2"]');
    fireEvent.click(button);
    expect(car.dataset.progress).toBe('0');
    advance(300);
    advance(400);
    expect(Number(car.dataset.progress)).toBeGreaterThan(0);
    fireEvent.click(button);
    expect(car.dataset.progress).toBe('0');
    const events = context.state.operations.slice(before);
    expect(events.map(op => op.eventType)).toEqual(['SELECT_ANSWER', 'SELECT_ANSWER']);
    expect(events.map(op => op.value.value_before)).toEqual(['route_1', 'route_2']);
    expect(events.map(op => op.value.value_after)).toEqual(['route_2', 'route_2']);
    expect(input).toHaveValue(7.9);
    expect(context.state.routeInputs.route1).toBe('7.90');
    expect(frames.size).toBe(1);
    const beforePause = context.state.operations.length;
    fireEvent.click(ui.getByRole('button', { name: '暂停车辆演示' }));
    expect(frames.size).toBe(0);
    expect(context.state.operations).toHaveLength(beforePause);
    fireEvent.click(ui.getByRole('button', { name: '播放车辆演示' }));
    expect(frames.size).toBe(1);
    ui.unmount();
    expect(frames.size).toBe(0);
  });
});
