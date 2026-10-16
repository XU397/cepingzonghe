import '@testing-library/jest-dom';
import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { G7HoneyViscosityProvider } from '../context/G7HoneyViscosityContext';
import { getDeclarationPageByStandardPageId } from '../declaration';
import Page09HoneySimulationExplore from '../pages/Page09HoneySimulationExplore';

describe('honey experiment instruction presentation', () => {
  it('keeps declared instruction text and illustrates controls without extra actions', () => {
    const content = getDeclarationPageByStandardPageId('page_08_simulation_explore')?.instances.find(
      instance => instance.instanceId === 'inst_experiment_operation_guide'
    )?.content;
    expect(content).toBeDefined();
    render(<G7HoneyViscosityProvider initialPageId="honey_simulation_explore"><Page09HoneySimulationExplore /></G7HoneyViscosityProvider>);
    const guide = screen.getByRole('list', { name: content!.title });
    const expectedText = content!.body.replaceAll('\n', '')
      .replaceAll('{icon_minus}', '-').replaceAll('{icon_plus}', '+')
      .replaceAll('{icon_start}', '计时开始').replaceAll('{icon_reset}', '重置')
      .replaceAll('{icon_time}', '0.0');
    expect(guide.textContent).toBe(expectedText);
    expect(guide.querySelectorAll('[data-guide-control]')).toHaveLength(5);
    expect(within(guide).queryAllByRole('button')).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: /^计时开始$/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^重置$/ })).toHaveLength(1);
  });
});
