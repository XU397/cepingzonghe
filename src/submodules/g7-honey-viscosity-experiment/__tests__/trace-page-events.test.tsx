import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  G7HoneyViscosityProvider,
  useG7HoneyViscosityContext,
} from '../context/G7HoneyViscosityContext';
import { useTracePageStart } from '../trace/useTracePageStart';
import type { OperationLog } from '../types';

const TRACE_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}(Z|[+-]\d{2}:\d{2})$/;

interface HarnessProps {
  pageId: 'honey_intro' | 'honey_question' | 'honey_simulation_explore';
  pageNumber: string;
  pageType: string;
}

function PageEventHarness({ pageId, pageNumber, pageType }: HarnessProps) {
  const { operations } = useG7HoneyViscosityContext();

  useTracePageStart({
    pageId,
    pageNumber,
    flowContext: {
      flowId: 'flow-honey',
      submoduleId: 'g7-honey-viscosity-experiment',
      stepIndex: 0,
      moduleName: '7年级蜂蜜黏度科学探究',
      pageId,
    },
    metadata: { initial_state: {} },
  });

  return (
    <pre data-testid="operations">
      {JSON.stringify({ operations, pageType })}
    </pre>
  );
}

const renderHarness = (props: HarnessProps) =>
  render(
    <G7HoneyViscosityProvider initialPageId={props.pageId}>
      <PageEventHarness {...props} />
    </G7HoneyViscosityProvider>
  );

type HarnessState = {
  operations: OperationLog[];
  pageType: string;
};

const readState = (): HarnessState =>
  JSON.parse(screen.getByTestId('operations').textContent || '{"operations":[],"pageType":""}') as HarnessState;

const readStartPage = () =>
  readState().operations.filter(operation => operation.eventType === 'START_PAGE');

describe('g7 honey trace page events', () => {
  it('emits a START_PAGE event when a honey A1_FLOW page mounts', async () => {
    renderHarness({ pageId: 'honey_intro', pageNumber: '1.02', pageType: 'HONEY_FLOW' });

    await waitFor(() => {
      expect(readStartPage()).toHaveLength(1);
    });

    const [startPage] = readStartPage();
    expect(startPage.time).toMatch(TRACE_TIMESTAMP_PATTERN);
    expect(startPage.value).toMatchObject({
      trace_id: expect.any(String),
      page_id: 'page_01_intro',
      page_type: 'HONEY_FLOW',
      target_id: 'page',
      target_type: 'page',
    });
  });

  it('emits a START_PAGE event when a honey D1 simulation page mounts', async () => {
    renderHarness({
      pageId: 'honey_simulation_explore',
      pageNumber: '1.09',
      pageType: 'HONEY_SIMULATION_ONLY',
    });

    await waitFor(() => {
      expect(readStartPage()).toHaveLength(1);
    });

    const [startPage] = readStartPage();
    expect(startPage.value).toMatchObject({
      page_id: 'page_08_simulation_explore',
      page_type: 'HONEY_SIMULATION_ONLY',
    });
  });

  it('does not emit duplicate START_PAGE for the same page on re-render', async () => {
    const { rerender } = renderHarness({
      pageId: 'honey_question',
      pageNumber: '1.03',
      pageType: 'HONEY_TEXT_SINGLE',
    });

    await waitFor(() => {
      expect(readStartPage()).toHaveLength(1);
    });

    rerender(
      <G7HoneyViscosityProvider initialPageId="honey_question">
        <PageEventHarness
          pageId="honey_question"
          pageNumber="1.03"
          pageType="B1_TEXT_SINGLE"
        />
      </G7HoneyViscosityProvider>
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(readStartPage()).toHaveLength(1);
  });
});
