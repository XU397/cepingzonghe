import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { G8BananaBrowningProvider } from '../context/G8BananaBrowningContext';
import { getDeclarationPageByStandardPageId } from '../declaration';
import Page09BananaBrowningSimulationMain from '../pages/Page09BananaBrowningSimulationMain';

describe('banana operation guide presentation', () => {
  it('illustrates the actual controls without changing declared text or adding actionable experiment buttons', () => {
    const guide = getDeclarationPageByStandardPageId('page_08_simulation_explore')?.instances.find(
      instance => instance.instanceId === 'inst_experiment_operation_guide'
    )?.content;
    expect(guide).toBeDefined();
    render(
      <G8BananaBrowningProvider initialPageId="banana_browning_simulation_main">
        <Page09BananaBrowningSimulationMain />
      </G8BananaBrowningProvider>
    );
    const list = screen.getByRole('list', { name: guide!.title });
    expect(list.textContent).toBe(guide!.body.split('\n').join(''));
    expect(list.querySelectorAll('[data-guide-control]')).toHaveLength(4);
    expect(within(list).queryAllByRole('button')).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: /^开始实验$/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^重置$/ })).toHaveLength(1);
  });
});
