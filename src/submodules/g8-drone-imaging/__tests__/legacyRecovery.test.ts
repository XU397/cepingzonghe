import { beforeEach, expect, it } from 'vitest';
import { restoreLegacy } from '../legacyRecovery';

const prefix = 'module.g8-drone-imaging.';
beforeEach(() => localStorage.clear());

it('从原页码键及旧短键恢复全文和无歧义选项，优先使用当前步骤', () => {
  localStorage.setItem(
    prefix + 'answers',
    JSON.stringify({
      P1_确认阅读: '已确认',
      P3_控制变量理由: { value: ' 保持无关变量相同  ' },
      P5_最小GSD焦距: 'B',
      'P3.05_最小GSD焦距': { value: 'C. 50毫米' },
      'P3.06_GSD变化趋势': { value: 'A. 增大' },
      'P3.07_优先调整因素': 'B. 否',
      'P3.07_理由说明': ' 最后一次输入 ',
    })
  );
  expect(restoreLegacy('cover', 0)).toEqual({ confirmRead: ['read'] });
  expect(restoreLegacy('hypothesis', 0)).toEqual({ controlVariableReason: ' 保持无关变量相同  ' });
  expect(restoreLegacy('focal_analysis', 0)).toEqual({ minGsdFocal: 'B' });
  expect(restoreLegacy('focal_analysis', 2)).toEqual({ minGsdFocal: 'C' });
  expect(restoreLegacy('height_analysis', 2)).toEqual({ gsdTrend: 'A' });
  expect(restoreLegacy('conclusion', 2)).toEqual({
    samePattern: 'B',
    patternReason: ' 最后一次输入 ',
  });
  expect(restoreLegacy('conclusion', 1)).toEqual({});
});

it.each([
  ['A', 'B'],
  ['A. 逐渐变小', 'B. 调整镜头焦距'],
  ['B. 增大', 'A. 降低飞行高度'],
])('旧映射和旧题的含义不明时，不将 %s / %s 搬到新题', (trend, answer) => {
  localStorage.setItem(
    prefix + 'answers',
    JSON.stringify({
      P6_GSD变化趋势: trend,
      P7_优先调整因素: answer,
      P7_理由说明: '旧题的理由',
    })
  );
  expect(restoreLegacy('height_analysis', 0)).toEqual({});
  expect(restoreLegacy('conclusion', 0)).toEqual({});
});

it('仅对旧记录明确的当前页恢复有效拍摄，跨页历史不抵本页要求', () => {
  localStorage.setItem(
    prefix + 'experimentHistory',
    JSON.stringify([
      { height: 100, focalLength: 24, gsd: 1, timestamp: '2026-12-12 10:00:00' },
      { height: 200, focalLength: 24, gsd: 1, timestamp: '2026-12-12 10:01:00' },
      null,
    ])
  );
  localStorage.setItem(prefix + 'lastPageId', 'height_analysis');
  expect(restoreLegacy('experiment_free', 0)).toEqual({});
  expect(restoreLegacy('height_analysis', 0)).toMatchObject({
    heightCapture: { runs: [], current: { result: { gsd: 1 } } },
  });
  localStorage.setItem(prefix + 'lastPageId', 'experiment_free');
  expect(restoreLegacy('experiment_free', 0)).toMatchObject({
    freeCapture: { runs: [{ runIndex: 1, params: { height: 100, focalLength: 24 } }], busy: false },
  });
});
