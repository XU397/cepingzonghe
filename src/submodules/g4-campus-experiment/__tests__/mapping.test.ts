import { describe, expect, it } from 'vitest';
import { validateMappingConfig as validateSharedMappingConfig } from '@shared/services/submission/submoduleAdapter';
import {
  ANSWER_KEY_TO_QUESTION,
  PAGE_CONFIGS,
  PAGE_DESC_MAP,
  PAGE_QUESTIONS,
  QUESTION_CODE_MAP,
  QUESTION_TEXT_MAP,
  SUBMODULE_MAPPING_CONFIG,
  formatAnswer,
  getDefaultTimers,
  getInitialPage,
  getNavigationMode,
  getNextPageId,
  getPageNumByPageId,
  getSubPageNumByPageId,
  getTotalSteps,
  validateMappingConfig,
} from '../mapping';

describe('g4-campus-experiment mapping', () => {
  it('本地 validateMappingConfig 通过', () => {
    const result = validateMappingConfig();
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('共享适配层 validateMappingConfig(SUBMODULE_MAPPING_CONFIG) 通过', () => {
    const result = validateSharedMappingConfig(SUBMODULE_MAPPING_CONFIG);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('14 个逻辑页配置完整（subPageNum 1..14 连续且页面描述非空）', () => {
    expect(PAGE_CONFIGS).toHaveLength(14);
    PAGE_CONFIGS.forEach((config, index) => {
      expect(config.subPageNum).toBe(index + 1);
      expect(PAGE_DESC_MAP[config.pageId as keyof typeof PAGE_DESC_MAP]).toBeTruthy();
      expect(PAGE_QUESTIONS[config.pageId as keyof typeof PAGE_QUESTIONS]).toBeDefined();
    });
    expect(PAGE_DESC_MAP.cover).toBe('任务封面');
    expect(PAGE_DESC_MAP['scene-14-ending']).toBe('尾声：时光里的来信');
  });

  it('每个问题键都能映射到唯一 code 与完整问题文本', () => {
    expect(Object.keys(QUESTION_CODE_MAP)).toHaveLength(16);
    Object.entries(ANSWER_KEY_TO_QUESTION).forEach(([answerKey, questionId]) => {
      expect(typeof QUESTION_CODE_MAP[questionId]).toBe('number');
      expect(QUESTION_TEXT_MAP[questionId]).toMatch(/^问题\d+/);
      expect(answerKey).toBeTruthy();
    });
  });

  describe('单选题格式化（"<字母>. <选项文本>"）', () => {
    it('Q1 场景1 队长行动（选项 id）', () => {
      expect(formatAnswer('Q1', 'ask_and_pool_materials')).toBe(
        'B. 先询问小明和小丽手里的资料，汇总后再决定',
      );
      expect(formatAnswer('Q1', 'study_map_first')).toBe(
        'A. 我先来研究地图，推出信件位置后告诉小明和小丽',
      );
    });

    it('Q1 直接传字母也归一化为同一格式', () => {
      expect(formatAnswer('Q1', 'B')).toBe('B. 先询问小明和小丽手里的资料，汇总后再决定');
    });

    it('Q2 场景2 队友资料回应', () => {
      expect(formatAnswer('Q2', 'organize_information')).toBe('B. 信息有点乱，咱们先把信息分分类。');
      expect(formatAnswer('Q2', 'take_both_cards')).toBe('C. 把两张卡都给我，我来统一看。');
    });

    it('Q4 场景4 理解分歧处理', () => {
      expect(formatAnswer('Q4', 'check_map_together')).toBe('C. 打开地图对照一下，看路是怎么画的。');
    });

    it('Q6a 场景6 信件位置推理', () => {
      expect(formatAnswer('Q6a', 'library')).toBe('B. 图书馆');
      expect(formatAnswer('Q6a', 'gym')).toBe('F. 体育馆');
    });

    it('Q7b 场景7 最优路线选择', () => {
      expect(formatAnswer('Q7b', 'route3')).toBe('C. 路线3');
      expect(formatAnswer('Q7b', 'route1')).toBe('A. 路线1');
    });

    it('Q9 场景9 意外情况预案', () => {
      expect(formatAnswer('Q9', 'option3')).toBe('C. 建议提前定好备选方案：路线2走不通就走路线3。');
    });

    it('Q10 场景10 面对路线1 建议', () => {
      expect(formatAnswer('Q10', 'option4')).toBe('D. 不行，路线1违规，路线2虽然远，但合规没超时。');
    });
  });

  describe('多选题格式化（逗号分隔完整选项）', () => {
    it('Q11 备忘录错误说法多选', () => {
      expect(formatAnswer('Q11', ['option1', 'option3'])).toBe(
        'A. 路线2经过了3个打卡点（教学楼、食堂、图书馆）。, C. 时间还剩余8.8分钟，我们可以去操场玩一圈再去食堂。',
      );
      expect(formatAnswer('Q11', ['option5'])).toBe(
        'E. 就算中途走错路了，只要最后到图书馆把信找到了，任务就算完成。',
      );
    });

    it('空多选返回空字符串（不入列）', () => {
      expect(formatAnswer('Q11', [])).toBe('');
    });
  });

  describe('场景3 分类题格式化（卡片编号列表）', () => {
    it('Q3a 信件线索分类', () => {
      expect(formatAnswer('Q3a', ['exclude_sports', 'exclude_classrooms'])).toBe(
        '1. 信件不在操场和体育馆, 3. 信件不在上课的地方',
      );
    });

    it('Q3b 路线规划分类', () => {
      expect(formatAnswer('Q3b', ['start_gate', 'time_and_speed', 'minimum_checkpoints'])).toBe(
        '2. 从校门口出发寻找信件, 4. 寻信限时30分（步行50米/分钟）, 7. 寻信路线至少经过2个打卡点',
      );
    });
  });

  it('Q7a 五条路线判断汇总格式化', () => {
    expect(
      formatAnswer('Q7a', {
        route1: 'unfit',
        route2: 'fit',
        route3: 'fit',
        route4: 'unfit',
        route5: 'unfit',
      }),
    ).toBe('路线1: 不符合, 路线2: 符合, 路线3: 符合, 路线4: 不符合, 路线5: 不符合');
  });

  describe('Q12 任务分配格式化', () => {
    it('全部连线', () => {
      expect(
        formatAnswer('Q12', { task_a: 'xiaoming', task_b: 'xiaoli', task_c: 'captain' }),
      ).toBe('任务A: 小明, 任务B: 小丽, 任务C: 你·队长');
    });

    it('仅列出已连线项（按任务 A/B/C 顺序）', () => {
      expect(formatAnswer('Q12', { task_b: 'captain' })).toBe('任务B: 你·队长');
      expect(formatAnswer('Q12', {})).toBe('');
    });
  });

  describe('自由文本题格式化', () => {
    it('Q5/Q6b/Q7c/Q8 收集 trim 后文本', () => {
      expect(formatAnswer('Q5', '  我们按地图和线索逐项核对  ')).toBe('我们按地图和线索逐项核对');
      expect(formatAnswer('Q6b', '因为线索说信件不在上课的地方')).toBe('因为线索说信件不在上课的地方');
      expect(formatAnswer('Q7c', '路线2满足全部规则')).toBe('路线2满足全部规则');
      expect(formatAnswer('Q8', '两条路线时间一样，建议先拿水再顺路看展览')).toBe(
        '两条路线时间一样，建议先拿水再顺路看展览',
      );
    });

    it('空文本/空白文本不入列', () => {
      expect(formatAnswer('Q5', '')).toBe('');
      expect(formatAnswer('Q5', '   ')).toBe('');
      expect(formatAnswer('Q6b', null)).toBe('');
      expect(formatAnswer('Q8', undefined)).toBe('');
    });
  });

  describe('页面导航与计时配置', () => {
    it('getInitialPage 按 subPageNum 恢复，非法值回退封面', () => {
      expect(getInitialPage('1')).toBe('cover');
      expect(getInitialPage('7')).toBe('scene-06');
      expect(getInitialPage('14')).toBe('scene-14-ending');
      expect(getInitialPage('abc')).toBe('cover');
      expect(getInitialPage('15')).toBe('cover');
      expect(getInitialPage('0')).toBe('cover');
    });

    it('getNavigationMode：封面 hidden，场景页 experiment', () => {
      expect(getNavigationMode('cover')).toBe('hidden');
      expect(getNavigationMode('scene-01')).toBe('experiment');
      expect(getNavigationMode('scene-12')).toBe('experiment');
      expect(getNavigationMode('scene-14-ending')).toBe('experiment');
    });

    it('getTotalSteps / getDefaultTimers', () => {
      expect(getTotalSteps()).toBe(14);
      expect(getDefaultTimers()).toEqual({ task: 1800 });
    });

    it('getSubPageNumByPageId / getPageNumByPageId / getNextPageId', () => {
      expect(getSubPageNumByPageId('cover')).toBe(1);
      expect(getSubPageNumByPageId('scene-14-ending')).toBe(14);
      expect(getSubPageNumByPageId(null)).toBe(1);
      expect(getPageNumByPageId('scene-07')).toBe('8');
      expect(getNextPageId('cover')).toBe('scene-01');
      expect(getNextPageId('scene-12')).toBe('scene-14-ending');
      expect(getNextPageId('scene-14-ending')).toBeNull();
    });
  });
});
