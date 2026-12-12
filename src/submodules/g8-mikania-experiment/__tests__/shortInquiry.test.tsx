import { Scene, InstancedMesh, Matrix4, Vector3 } from 'three';
import { buildLab, disposeLab } from '../scene/lab';
import { render } from '@testing-library/react';
import { task } from '../task';
import { SEEDS, observe } from '../scene/observation';
import { restoreLegacy, clearModuleStorage } from '../legacy';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { TASK_DECLARATION as declaration, DECLARATION_PAGE_CONFIGS } from '../declaration';
import { QUESTION_TEXT_MAP, resolvePageNum } from '../mapping';
import { describe, expect, it } from 'vitest';
import { germination } from '../model';
import { GERMINATION_BY_CONCENTRATION } from '../utils/experimentData';

describe('薇甘菊模拟实验', () => {
  it.each([
    [0, [0, 45, 68, 72, 75, 78, 78]],
    [5, [0, 15, 30, 40, 50, 55, 60]],
    [10, [0, 10, 22, 35, 45, 50, 55]],
  ] as const)('%i mg/ml 下连续七天的实测读数与结论图一致', (concentration, rates) => {
    expect(GERMINATION_BY_CONCENTRATION[`${concentration}mg/ml`]).toEqual(rates);
    rates.forEach((rate, index) => {
      const params = { concentration, days: index + 1 };
      expect(germination.canRun(params)).toBe(true);
      expect(germination.compute(params)).toEqual({ germinationRate: rate, sproutedCount: rate });
    });
  });

  it('0 mg/ml、4天可直接开始，等待3500ms，运行中不可重置，无效档位不产生读数', () => {
    expect(germination.parameters.map(p => p.initial)).toEqual([0, 4]);
    expect(germination.durationMs).toBe(3500);
    expect(germination.allowResetWhileRunning).toBe(false);
    for (const [concentration, days] of [
      [1, 4],
      [0, 0],
      [5, 3.5],
      [10, 8],
    ]) {
      expect(germination.canRun({ concentration, days })).toBe(false);
      expect(() => germination.compute({ concentration, days })).toThrow();
    }
  });
});

describe('七个逻辑页', () => {
  it('保留封面确认、原字数和阅读时间，封面勾选只记行为', () => {
    expect(task).toMatchObject({
      minChars: { design: 5, reason: 10 },
      trimForLength: false,
      noticeSeconds: 38,
      backgroundSeconds: 0,
      submitNotice: false,
    });
    expect(declaration.pages[0].instances.at(-1)).toMatchObject({
      componentId: 'hci.choice.multi',
      options: [{ optionId: 'read' }],
      required: true,
    });
  });

  it('保留六个步骤和同一页码映射，每页材料和行为实例都可导出', () => {
    expect(validateTaskDeclaration(declaration, BUILTIN_COMPONENT_DECLARATIONS)).toEqual({
      ok: true,
      errors: [],
    });
    expect(declaration.pages.map(p => p.pageId)).toEqual([
      'page_00_notice',
      'page_01_intro',
      'page_02_step_q1',
      'page_03_sim_exp',
      'page_04_q2_data',
      'page_05_q3_trend',
      'page_06_q4_conc',
    ]);
    declaration.pages.forEach(({ pageId, instances, pageType }, i) => {
      expect(DECLARATION_PAGE_CONFIGS[i]).toMatchObject({
        pageId,
        stepIndex: 0,
        subPageNum: i + 1,
      });
      expect(task.mapping[i].stepIndex).toBe(i);
      expect(resolvePageNum(String(i + 1))).toBe(pageId);
      expect(pageType).toMatch(/^MIKANIA_/);
      expect(instances[0].content?.body).toBeTruthy();
    });
    expect(
      declaration.pages
        .flatMap(p => p.instances)
        .filter(i => i.componentId === 'hci.experiment.simulation')
        .map(i => i.required)
    ).toEqual([true, false, false]);
  });

  it('题干、旧答案映射与学生看到的限定条件一致', () => {
    const questions = declaration.pages
      .flatMap(p => p.instances)
      .filter(i => ['hci.text.input', 'hci.choice.single'].includes(i.componentId))
      .map(i => i.questionText);
    expect(questions).toEqual(Object.values(QUESTION_TEXT_MAP));
    expect(questions[0]).toContain('每个培养皿中放置相同的100颗薇甘菊种子');
    expect(questions[1]).toContain('在第5天时');
    expect(questions[2]).toContain('随菟丝子水浸液浓度升高如何变化');
    expect(questions[3]).toContain('有效抑制薇甘菊生长');
    expect(questions[4]).toContain('结合图中数据说明理由');
    expect(resolvePageNum('page_unknown')).toBe('page_00_notice');
  });
});

describe('旧草稿', () => {
  const storage = 'module.g8-mikania-experiment.';
  const history = [
    { concentration: '5mg/ml', days: 1, germinationRate: 0, timestamp: '2026-12-12 10:00:10' },
  ];
  it('复原本页原文、完整选项、旧判断值和勾选，不接受冲突的字母和标签', () => {
    localStorage.setItem(storage + 'noticeConfirmed', 'true');
    localStorage.setItem(
      storage + 'answers',
      JSON.stringify({
        Q1_控制变量原因: '  保证实验公平 ',
        Q2_抑制作用浓度: 'B. 5mg/ml',
        Q3_发芽率趋势: 'B. 逐渐升高',
        Q4a_菟丝子有效性: '否',
        Q4b_结论理由: '请看第5天的发芽数据。',
      })
    );
    expect(restoreLegacy('page_00_notice', 2)).toEqual({ inst_notice_confirm: ['read'] });
    expect(restoreLegacy('page_02_step_q1', 2)).toEqual({ inst_seed_number: '  保证实验公平 ' });
    expect(restoreLegacy('page_04_q2_data', 2)).toEqual({ inst_inhibition: 'B' });
    expect(restoreLegacy('page_05_q3_trend', 2)).toEqual({});
    expect(restoreLegacy('page_06_q4_conc', 2)).toEqual({
      inst_judgment: 'B',
      inst_reason: '请看第5天的发芽数据。',
    });
    clearModuleStorage();
    expect(restoreLegacy('page_06_q4_conc', 2)).toEqual({});
  });

  it('第1天0%可复原，历史仅进入第4页，其他页只借用画面', () => {
    localStorage.setItem(
      storage + 'experimentState',
      JSON.stringify({
        concentration: '5mg/ml',
        days: 1,
        currentResult: 0,
        history,
      })
    );
    const snapshot = restoreLegacy('page_03_sim_exp', 0)
      .inst_practice as import('@shared/shortInquiry/types').ExperimentSnapshot;
    expect(snapshot.current?.result.germinationRate).toBe(0);
    expect(germination.history(4, snapshot.runs)).toEqual({
      suffix: '实验历史',
      data: { runs: history },
    });
    expect(germination.history(5, snapshot.runs)).toBeNull();
    expect(germination.history(6, snapshot.runs)).toBeNull();
    expect(restoreLegacy('page_04_q2_data', 0)).toMatchObject({
      inst_comparison_experiment: { runs: [], current: { result: { germinationRate: 0 } } },
    });
    localStorage.setItem(
      storage + 'experimentState',
      JSON.stringify({
        concentration: '0mg/ml',
        days: 4,
        currentResult: 0,
        history,
      })
    );
    expect(restoreLegacy('page_03_sim_exp', 0)).toMatchObject({ inst_practice: { current: null } });
    localStorage.setItem(storage + 'experimentState', '{');
    expect(restoreLegacy('page_03_sim_exp', 0)).toEqual({});
    clearModuleStorage();
  });
});

describe('实验画面与读数', () => {
  const { Svg, renderReading } = task.experiment;
  const scene = {
    params: { concentration: 0, days: 4 },
    result: null,
    running: false,
    progress: 0,
    reducedMotion: false,
  };
  it('100颗种子位置不重叠，液滴落下后、实验到期前不提前显示结果', () => {
    const trial = { ...scene, result: germination.compute(scene.params), running: true };
    expect(SEEDS).toHaveLength(100);
    for (const [i, seed] of SEEDS.entries()) {
      expect(Math.hypot(seed.x, seed.z)).toBeLessThan(168);
      for (const other of SEEDS.slice(i + 1))
        expect(Math.hypot(seed.x - other.x, seed.z - other.z)).toBeGreaterThan(20);
    }
    expect(observe({ ...trial, progress: 0.43 }).dropSize).toBeGreaterThan(0);
    expect(observe({ ...trial, progress: 0.43, reducedMotion: true }).dropSize).toBe(0);
    for (const state of [
      scene,
      { ...trial, progress: 0.62 },
      { ...trial, progress: 0.999, reducedMotion: true },
    ]) {
      const view = render(
        <>
          <Svg {...state} />
          {renderReading(state)}
        </>
      );
      expect(view.container.querySelectorAll('[data-seed]')).toHaveLength(100);
      expect(view.container.querySelectorAll('[data-sprouted="true"]')).toHaveLength(0);
      expect(view.container.textContent).not.toMatch(/\d+%/);
      view.unmount();
    }
  });
  it('21组可见芽数与DOM读数相符，低动态模式也保留真实0%和相同萌发顺序', () => {
    for (const concentration of [0, 5, 10])
      for (let days = 1; days <= 7; days++) {
        const params = { concentration, days };
        const result = germination.compute(params);
        const completed = { ...scene, params, progress: 1, result, reducedMotion: days % 2 === 1 };
        const view = render(
          <>
            <Svg {...completed} />
            {renderReading(completed)}
          </>
        );
        const sprouts = Array.from(view.container.querySelectorAll('[data-sprouted="true"]'));
        expect(sprouts).toHaveLength(result.sproutedCount);
        expect(sprouts.map(el => el.getAttribute('data-seed'))).toEqual(
          SEEDS.filter(seed => seed.rank < result.sproutedCount).map(seed => String(seed.id))
        );
        expect(view.container.textContent).toContain(`${result.germinationRate}%`);
        view.unmount();
      }
  });
});

it('Three.js 实物场景在21组结果与运行状态下均与平面布点一致，释放全部绘制对象', () => {
  const scene = new Scene();
  const lab = buildLab(scene);
  lab.resize(740 / 384);
  lab.camera.updateMatrixWorld();
  const bodies = scene.getObjectByName('seeds') as InstancedMesh;
  const stems = scene.getObjectByName('stems') as InstancedMesh;
  const leaves = scene.getObjectByName('leaves') as InstancedMesh;
  const matrix = new Matrix4();
  expect(bodies.count).toBe(100);
  for (const seed of SEEDS) {
    bodies.getMatrixAt(seed.id, matrix);
    const center = new Vector3().setFromMatrixPosition(matrix).project(lab.camera);
    expect((center.x + 1) * 370).toBeCloseTo(365 + seed.x);
    expect(
      Math.abs((1 - center.y) * 192 - (207 + seed.z * 0.83 - 24 * Math.sqrt(1 - 0.83 ** 2)))
    ).toBeLessThan(1);
  }
  for (const concentration of [0, 5, 10])
    for (let days = 1; days <= 7; days++) {
      const params = { concentration, days };
      const result = germination.compute(params);
      const trial = { params, result: null, running: true, reducedMotion: false };
      const { Svg, renderReading } = task.experiment;
      let previous = 0;
      for (const progress of [0.62, 0.7, 0.85, 0.999, 1]) {
        const state = { ...trial, progress };
        lab.apply(state);
        const view = render(
          <>
            <Svg {...state} />
            {renderReading(state)}
          </>
        );
        const ids = [...view.container.querySelectorAll('[data-sprouted="true"]')].map(el =>
          el.getAttribute('data-seed')
        );
        expect(ids).toEqual(SEEDS.filter(s => s.rank < stems.count).map(s => String(s.id)));
        expect(view.container.textContent).not.toMatch(/\d+%/);
        expect(leaves.count).toBe(stems.count * 2);
        if (progress < 0.65 || !result.sproutedCount) {
          expect(stems.count).toBe(0);
        } else {
          if (progress < 1) expect(stems.count).toBeGreaterThan(previous);
          expect(stems.count).toBeLessThan(result.sproutedCount);
        }
        previous = stems.count;
        view.unmount();
      }
      lab.apply({ ...trial, progress: 0.999, reducedMotion: true });
      expect(stems.count).toBe(0);
      expect(leaves.count).toBe(0);
      lab.apply({ result, params, running: false, progress: 1, reducedMotion: days % 2 === 1 });
      expect(stems.count).toBe(result.sproutedCount);
      expect(leaves.count).toBe(result.sproutedCount * 2);
      const visible = new Set();
      for (let i = 0; i < stems.count; i++) {
        stems.getMatrixAt(i, matrix);
        const { x, z } = new Vector3().setFromMatrixPosition(matrix);
        visible.add(`${x},${z}`);
      }
      expect(visible).toEqual(
        new Set(SEEDS.filter(s => s.rank < result.sproutedCount).map(s => `${s.x},${s.z}`))
      );
    }
  disposeLab(scene);
  expect(scene.children).toHaveLength(0);
});

it('背景与步骤页提供原图，结论页为模型生成的完整三条曲线', () => {
  const Plants = task.media![2]!;
  const Dishes = task.media![3]!;
  const Chart = task.media![7]!;
  const plants = render(<Plants />);
  expect(plants.getAllByRole('img').map(el => el.getAttribute('alt'))).toEqual([
    '薇甘菊',
    '菟丝子',
  ]);
  plants.unmount();
  const dishes = render(<Dishes />);
  expect(dishes.getAllByRole('img')).toHaveLength(3);
  dishes.unmount();
  const chart = render(<Chart />).getByRole('img');
  expect(chart.querySelectorAll('path')).toHaveLength(3);
  expect(chart.querySelectorAll('circle')).toHaveLength(21);
  expect(chart.textContent).toContain('10mg/ml，第5天，发芽率45%');
});
