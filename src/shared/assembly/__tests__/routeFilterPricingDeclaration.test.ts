import { describe, expect, it } from 'vitest';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import {
  BUILTIN_COMPONENT_DECLARATIONS,
  getBuiltinComponentDeclaration,
} from '../builtinComponentDeclarations';
import { buildTaskFieldRegistry } from '../export/taskRegistry';
import { buildContractPackage } from '../export/contractPackage';
import {
  DEFAULT_PRICING_KEYBOARD_LAYOUT,
  pricingCalcFieldId,
  pricingTotalFieldId,
  routeMileageFieldId,
  type ComponentDeclaration,
  type TaskDeclaration,
} from '../types';

/**
 * HCI-CP-04 S1：地图路线 / 条件筛选 / 计价键盘三个共享机制的声明模型扩展。
 *
 * - routeMap / filter / pricing 配置仅归属对应 kind（必填/禁带语义与
 *   experiment/timeline 先例一致）；
 * - 派生子字段（里程输入/计算过程/总价输入）进入 field registry，
 *   与页内其他实例 fieldId 冲突时在声明校验阶段拒绝；
 * - 合同包 manifest 实例条目随包发布三类配置（任务材料与规则随包可追溯）。
 */

const digest = (value: string) =>
  Array.from(value).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 7).toString(16);

const fixtureComponents: ComponentDeclaration[] = [
  {
    componentId: 'hci.content.block',
    componentKind: 'content',
    version: '1.0.0',
    displayName: '内容呈现块',
    description: '内容',
    configKeys: ['content.body'],
    valueStructure: '无答案值',
    events: [{ eventType: 'CONTENT_EXPOSE', whenToEmit: '挂载', actor: 'system' }],
    collectionBoundary: '仅边界事件',
  },
  {
    componentId: 'hci.map.route',
    componentKind: 'route_map',
    version: '1.0.0',
    displayName: '地图路线选择',
    description: '地图',
    configKeys: ['routeMap'],
    valueStructure: '{selectedRouteId, mileages}',
    events: [
      { eventType: 'SELECT_ANSWER', whenToEmit: '点击路线按钮', actor: 'student' },
      { eventType: 'TEXT_CHANGE', whenToEmit: '里程输入', actor: 'student' },
    ],
    collectionBoundary: '选择与文本合并粒度',
  },
  {
    componentId: 'hci.filter.condition',
    componentKind: 'condition_filter',
    version: '1.0.0',
    displayName: '条件筛选',
    description: '筛选',
    configKeys: ['filter'],
    valueStructure: '{selectedItemIds}',
    events: [{ eventType: 'CHECKBOX_TOGGLE', whenToEmit: '点亮/取消条目', actor: 'student' }],
    collectionBoundary: '每次勾选/取消一条',
  },
  {
    componentId: 'hci.pricing.keyboard',
    componentKind: 'pricing_input',
    version: '1.0.0',
    displayName: '计价键盘',
    description: '键盘',
    configKeys: ['pricing'],
    valueStructure: '{calculationProcess, totalPrice}',
    events: [{ eventType: 'TEXT_CHANGE', whenToEmit: '按键/总价输入', actor: 'student' }],
    collectionBoundary: '文本合并粒度',
  },
];

const buildTask = (overrides: {
  instances: TaskDeclaration['pages'][0]['instances'];
}): TaskDeclaration => ({
  moduleId: 'hci-cp04-decl-test',
  moduleName: 'CP04 声明测试',
  declarationVersion: '1.0.0',
  taskFamily: 'hci-cp04-decl-test',
  pages: [
    {
      pageId: 'cp04_decl_page',
      pageType: 'HCI_CP04_DECL_PAGE',
      order: 1,
      title: '声明测试页',
      instances: overrides.instances,
      facts: [],
    },
  ],
  contractRefs: [
    { contractId: 'hci-common-l2-contract', version: '1.1.0', relationship: 'inherits' },
  ],
  source: { repo: 'cp', path: 'src/submodules/hci-cp04-decl-test/declaration.ts' },
});

const routeMapConfig = {
  stations: [
    { stationId: 'station_a', name: 'A 站', x: 10, y: 15, isCore: true },
    { stationId: 'station_mid', name: '中途站', x: 30, y: 30 },
    { stationId: 'station_home', name: '家', x: 50, y: 50, isCore: true },
  ],
  routes: [
    {
      routeId: 'route_1',
      name: '路线 1',
      color: '#F59E0B',
      path: ['station_a', 'station_mid', 'station_home'],
      segments: [4.26, 3.64],
      totalDistance: 7.9,
      mileageEditable: true,
    },
    {
      routeId: 'route_2',
      name: '路线 2',
      path: ['station_a', 'station_home'],
      segments: [8.65],
      totalDistance: 8.65,
    },
  ],
};

const filterConfig = {
  columns: [
    { columnId: 'train_no', label: '车次' },
    { columnId: 'depart_arrive', label: '出发时间(到达时间)' },
  ],
  items: [
    {
      itemId: 'train_d175',
      displayName: 'D175',
      columnValues: { train_no: 'D175', depart_arrive: '12:36 → 14:06' },
    },
    {
      itemId: 'train_c751',
      displayName: 'C751',
      columnValues: { train_no: 'C751', depart_arrive: '14:38 → 16:25' },
    },
  ],
  conditions: ['出发时间在11时后', '到达时间在18时30分前'],
};

const validInstances: TaskDeclaration['pages'][0]['instances'] = [
  {
    instanceId: 'inst_intro',
    componentId: 'hci.content.block',
    fieldId: 'intro_content',
    content: { body: '说明' },
  },
  {
    instanceId: 'inst_route',
    componentId: 'hci.map.route',
    fieldId: 'field_route',
    questionText: '查看路线并计算里程',
    required: true,
    routeMap: routeMapConfig,
  },
  {
    instanceId: 'inst_filter',
    componentId: 'hci.filter.condition',
    fieldId: 'field_filter',
    questionText: '选出符合条件的车次',
    required: true,
    filter: filterConfig,
  },
  {
    instanceId: 'inst_pricing',
    componentId: 'hci.pricing.keyboard',
    fieldId: 'field_pricing',
    questionText: '列出计算过程并填写总票价',
    required: true,
    pricing: {},
  },
];

describe('route_map / condition_filter / pricing_input declaration validation (HCI-CP-04 S1)', () => {
  it('accepts a task using all three mechanisms', () => {
    const result = validateTaskDeclaration(buildTask({ instances: validInstances }), fixtureComponents);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('registers the three builtin component declarations with catalog-safe ids', () => {
    ['hci.map.route', 'hci.filter.condition', 'hci.pricing.keyboard'].forEach(componentId => {
      const declaration = getBuiltinComponentDeclaration(componentId);
      expect(declaration).toBeDefined();
      expect(declaration!.componentId).toMatch(/^hci\.[a-z0-9_.]+$/);
      expect(declaration!.events.length).toBeGreaterThan(0);
      expect(declaration!.collectionBoundary.length).toBeGreaterThan(0);
    });
    const kinds = BUILTIN_COMPONENT_DECLARATIONS.map(component => component.componentKind).sort();
    expect(kinds).toEqual([
      'condition_filter',
      'content',
      'experiment',
      'multi_choice',
      'pricing_input',
      'route_map',
      'single_choice',
      'text_input',
      'timeline_plan',
    ]);
  });

  it('exposes the g4 original keyboard layout as the default', () => {
    expect(DEFAULT_PRICING_KEYBOARD_LAYOUT).toEqual([
      ['0', '6', '+'],
      ['1', '7', '-'],
      ['2', '8', '×'],
      ['3', '9', '÷'],
      ['4', '.', '='],
      ['5', '↵'],
    ]);
  });

  describe('route_map config', () => {
    it('rejects a route_map instance without routeMap config', () => {
      const result = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_route' ? { ...instance, routeMap: undefined } : instance
          ),
        }),
        fixtureComponents
      );
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('routeMap'))).toBe(true);
    });

    it('rejects duplicate station ids and out-of-range coordinates', () => {
      const task = buildTask({
        instances: validInstances.map(instance =>
          instance.instanceId === 'inst_route'
            ? {
                ...instance,
                routeMap: {
                  ...routeMapConfig,
                  stations: [
                    { stationId: 'station_a', name: 'A', x: 10, y: 15 },
                    { stationId: 'station_a', name: 'A 重复', x: 120, y: 15 },
                  ],
                },
              }
            : instance
        ),
      });
      const result = validateTaskDeclaration(task, fixtureComponents);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('stationId "station_a" 重复'))).toBe(true);
      expect(result.errors.some(e => e.includes('x/y 必须是 0-100'))).toBe(true);
    });

    it('rejects route paths referencing unknown stations and segment count mismatch', () => {
      const unknownStationTask = buildTask({
        instances: validInstances.map(instance =>
          instance.instanceId === 'inst_route'
            ? {
                ...instance,
                routeMap: {
                  ...routeMapConfig,
                  routes: [
                    {
                      ...routeMapConfig.routes[0],
                      path: ['station_a', 'station_unknown', 'station_home'],
                    },
                  ],
                },
              }
            : instance
        ),
      });
      const unknownStationResult = validateTaskDeclaration(unknownStationTask, fixtureComponents);
      expect(unknownStationResult.ok).toBe(false);
      expect(
        unknownStationResult.errors.some(e => e.includes('route_1') && e.includes('不存在的站点'))
      ).toBe(true);

      const mismatchTask = buildTask({
        instances: validInstances.map(instance =>
          instance.instanceId === 'inst_route'
            ? {
                ...instance,
                routeMap: {
                  ...routeMapConfig,
                  routes: [
                    {
                      ...routeMapConfig.routes[0],
                      // path 3 站（2 段）但只给 1 段里程
                      segments: [4.26],
                    },
                  ],
                },
              }
            : instance
        ),
      });
      const mismatchResult = validateTaskDeclaration(mismatchTask, fixtureComponents);
      expect(mismatchResult.ok).toBe(false);
      expect(
        mismatchResult.errors.some(e => e.includes('route_1') && e.includes('segments 数量必须等于'))
      ).toBe(true);
    });

    it('rejects non-positive totalDistance or segment values', () => {
      const task = buildTask({
        instances: validInstances.map(instance =>
          instance.instanceId === 'inst_route'
            ? {
                ...instance,
                routeMap: {
                  ...routeMapConfig,
                  routes: [
                    { ...routeMapConfig.routes[0], totalDistance: 0 },
                    { ...routeMapConfig.routes[1], segments: [-1] },
                  ],
                },
              }
            : instance
        ),
      });
      const result = validateTaskDeclaration(task, fixtureComponents);
      expect(result.ok).toBe(false);
      expect(result.errors.filter(e => e.includes('totalDistance 必须为正数'))).toHaveLength(1);
      expect(result.errors.filter(e => e.includes('segments 各段必须为正数'))).toHaveLength(1);
    });

    it('forbids routeMap on non route_map components', () => {
      const result = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_filter'
              ? { ...instance, routeMap: routeMapConfig }
              : instance
          ),
        }),
        fixtureComponents
      );
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('不允许携带 routeMap'))).toBe(true);
    });
  });

  describe('condition_filter config', () => {
    it('rejects a condition_filter instance without filter config', () => {
      const result = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_filter' ? { ...instance, filter: undefined } : instance
          ),
        }),
        fixtureComponents
      );
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('filter'))).toBe(true);
    });

    it('rejects duplicate item ids, duplicate columns and missing column values', () => {
      const task = buildTask({
        instances: validInstances.map(instance =>
          instance.instanceId === 'inst_filter'
            ? {
                ...instance,
                filter: {
                  ...filterConfig,
                  columns: [
                    { columnId: 'train_no', label: '车次' },
                    { columnId: 'train_no', label: '车次重复' },
                    { columnId: 'duration', label: '时长' },
                  ],
                  items: [
                    {
                      itemId: 'train_d175',
                      displayName: 'D175',
                      columnValues: { train_no: 'D175', depart_arrive: '12:36 → 14:06' },
                    },
                    {
                      itemId: 'train_d175',
                      displayName: 'D175 重复',
                      columnValues: { train_no: 'D175' },
                    },
                  ],
                },
              }
            : instance
        ),
      });
      const result = validateTaskDeclaration(task, fixtureComponents);
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('itemId "train_d175" 重复'))).toBe(true);
      expect(result.errors.some(e => e.includes('columnId "train_no" 重复'))).toBe(true);
      expect(
        result.errors.some(e => e.includes('train_d175') && e.includes('缺少列 duration'))
      ).toBe(true);
    });

    it('rejects empty condition material strings', () => {
      const result = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_filter'
              ? { ...instance, filter: { ...filterConfig, conditions: ['  '] } }
              : instance
          ),
        }),
        fixtureComponents
      );
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('conditions') && e.includes('非空字符串'))).toBe(
        true
      );
    });

    it('F1: validates the selectionMode enum and exports it as selection_mode in the manifest', () => {
      const invalid = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_filter'
              ? { ...instance, filter: { ...filterConfig, selectionMode: 'multi' as never } }
              : instance
          ),
        }),
        fixtureComponents
      );
      expect(invalid.ok).toBe(false);
      expect(
        invalid.errors.some(e => e.includes("filter.selectionMode 必须是 'single' 或 'multiple'"))
      ).toBe(true);

      const contractText = JSON.stringify({
        contract_id: 'hci-common-l2-contract',
        contract_version: '1.1.0',
      });
      const build = buildContractPackage({
        task: buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_filter'
              ? { ...instance, filter: { ...filterConfig, selectionMode: 'single' } }
              : instance
          ),
        }),
        components: fixtureComponents,
        pageNumberBindings: [
          { pageId: 'cp04_decl_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.01' },
        ],
        contractFileContents: { 'hci_common_l2_contract.v1.1.0.json': contractText },
        digest,
        generatorVersion: '1.0.0',
      });
      const manifest = build.files['task-manifest.json'] as {
        pages: Array<{ instances: Array<Record<string, unknown>> }>;
      };
      const filterEntry = manifest.pages[0].instances.find(
        entry => entry.instance_id === 'inst_filter'
      );
      expect((filterEntry!.filter as { selection_mode?: string }).selection_mode).toBe('single');
    });

    it('forbids filter on non condition_filter components', () => {
      const result = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_route' ? { ...instance, filter: filterConfig } : instance
          ),
        }),
        fixtureComponents
      );
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('不允许携带 filter'))).toBe(true);
    });
  });

  describe('pricing config', () => {
    it('accepts a custom keyboard layout and validates its shape', () => {
      const withLayout = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_pricing'
              ? { ...instance, pricing: { layout: [['1', '+'], ['2', '↵']] } }
              : instance
          ),
        }),
        fixtureComponents
      );
      expect(withLayout.errors).toEqual([]);

      const badLayout = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_pricing'
              ? { ...instance, pricing: { layout: [['1'], []] } }
              : instance
          ),
        }),
        fixtureComponents
      );
      expect(badLayout.ok).toBe(false);
      expect(badLayout.errors.some(e => e.includes('pricing.layout'))).toBe(true);
    });

    it('forbids pricing on non pricing_input components', () => {
      const result = validateTaskDeclaration(
        buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_route' ? { ...instance, pricing: {} } : instance
          ),
        }),
        fixtureComponents
      );
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('不允许携带 pricing'))).toBe(true);
    });
  });

  describe('derived sub-field ids', () => {
    it('derives stable mileage/calc/total field ids', () => {
      expect(routeMileageFieldId('field_route', 'route_1')).toBe(
        'field_route__mileage_route_1'
      );
      expect(pricingCalcFieldId('field_pricing')).toBe('field_pricing__calc_process');
      expect(pricingTotalFieldId('field_pricing')).toBe('field_pricing__total_price');
    });

    it('rejects page field ids colliding with derived sub-field ids', () => {
      const result = validateTaskDeclaration(
        buildTask({
          instances: [
            ...validInstances,
            {
              instanceId: 'inst_extra_text',
              componentId: 'hci.content.block',
              fieldId: 'field_route__mileage_route_1',
              content: { body: '冲突字段' },
            },
          ],
        }),
        fixtureComponents
      );
      expect(result.ok).toBe(false);
      expect(result.errors.some(e => e.includes('field_route__mileage_route_1'))).toBe(true);
    });

    it('F3: reports malformed routeMap configs as structured errors instead of throwing', () => {
      const malformedConfigs: unknown[] = [
        // routes 整体缺失
        { stations: routeMapConfig.stations },
        // routes 非数组
        { stations: routeMapConfig.stations, routes: { route_1: {} } },
        // routes 含 null / 空元素
        { stations: routeMapConfig.stations, routes: [null, {}] },
      ];
      malformedConfigs.forEach(malformed => {
        const task = buildTask({
          instances: validInstances.map(instance =>
            instance.instanceId === 'inst_route'
              ? { ...instance, routeMap: malformed }
              : instance
          ),
        });
        // 旧缺陷形态：derivedSubFieldIds 先于结构校验消费 .filter/.mileageEditable，
        // routes 缺失/{}/[null] 直接 TypeError；修复后必须返回结构化 {ok:false, errors}
        let result: ReturnType<typeof validateTaskDeclaration> | null = null;
        expect(() => {
          result = validateTaskDeclaration(task, fixtureComponents);
        }).not.toThrow();
        expect(result!.ok).toBe(false);
        expect(result!.errors.length).toBeGreaterThan(0);
        expect(
          result!.errors.some(e => e.includes('routeMap.routes') || e.includes('routeId'))
        ).toBe(true);
      });
    });
  });

  describe('field registry derivation', () => {
    const registry = buildTaskFieldRegistry(
      buildTask({ instances: validInstances }),
      fixtureComponents,
      digest
    );
    const pageFields = registry.pages.cp04_decl_page.fields;

    it('derives route options and mileage sub-fields for editable routes only', () => {
      const routeField = pageFields.field_route;
      expect(routeField.field_role).toBe('route_map');
      expect(Object.keys(routeField.options || {})).toEqual(['route_1', 'route_2']);
      expect(routeField.options!.route_1).toEqual({ option_index: 1, label: '路线 1' });

      const mileageField = pageFields[routeMileageFieldId('field_route', 'route_1')];
      expect(mileageField).toMatchObject({
        field_role: 'route_mileage_input',
        instance_id: 'inst_route',
        required: false,
      });
      // route_2 未声明 mileageEditable：不派生里程子字段
      expect(pageFields[routeMileageFieldId('field_route', 'route_2')]).toBeUndefined();
    });

    it('derives condition filter item options', () => {
      const filterField = pageFields.field_filter;
      expect(filterField.field_role).toBe('condition_filter');
      expect(Object.keys(filterField.options || {})).toEqual(['train_d175', 'train_c751']);
      expect(filterField.options!.train_c751).toEqual({ option_index: 2, label: 'C751' });
    });

    it('derives pricing calc/total sub-fields', () => {
      const pricingField = pageFields.field_pricing;
      expect(pricingField.field_role).toBe('pricing_input');
      expect(pageFields[pricingCalcFieldId('field_pricing')]).toMatchObject({
        field_role: 'pricing_calc_input',
        instance_id: 'inst_pricing',
      });
      expect(pageFields[pricingTotalFieldId('field_pricing')]).toMatchObject({
        field_role: 'pricing_total_input',
        instance_id: 'inst_pricing',
      });
    });
  });

  describe('contract package export', () => {
    const contractText = JSON.stringify({
      contract_id: 'hci-common-l2-contract',
      contract_version: '1.1.0',
    });

    it('publishes route_map / filter / pricing configs in task manifest instance entries', () => {
      const build = buildContractPackage({
        task: buildTask({ instances: validInstances }),
        components: fixtureComponents,
        pageNumberBindings: [
          { pageId: 'cp04_decl_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.01' },
        ],
        contractFileContents: { 'hci_common_l2_contract.v1.1.0.json': contractText },
        digest,
        generatorVersion: '1.0.0',
      });
      const manifest = build.files['task-manifest.json'] as {
        pages: Array<{
          instances: Array<Record<string, unknown>>;
        }>;
      };
      const entries = manifest.pages[0].instances;
      const routeEntry = entries.find(entry => entry.instance_id === 'inst_route');
      expect(routeEntry!.route_map).toEqual(routeMapConfig);
      const filterEntry = entries.find(entry => entry.instance_id === 'inst_filter');
      expect(filterEntry!.filter).toEqual(filterConfig);
      const pricingEntry = entries.find(entry => entry.instance_id === 'inst_pricing');
      expect(pricingEntry!.pricing).toEqual({});
    });

    it('keeps config presence identity-sensitive (changing route mileage changes bundleHash)', () => {
      const buildBase = buildContractPackage({
        task: buildTask({ instances: validInstances }),
        components: fixtureComponents,
        pageNumberBindings: [
          { pageId: 'cp04_decl_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.01' },
        ],
        contractFileContents: { 'hci_common_l2_contract.v1.1.0.json': contractText },
        digest,
        generatorVersion: '1.0.0',
      });
      const editedInstances = validInstances.map(instance =>
        instance.instanceId === 'inst_route'
          ? {
              ...instance,
              routeMap: {
                ...routeMapConfig,
                routes: [
                  { ...routeMapConfig.routes[0], mileageEditable: false },
                  routeMapConfig.routes[1],
                ],
              },
            }
          : instance
      );
      const buildEdited = buildContractPackage({
        task: buildTask({ instances: editedInstances }),
        components: fixtureComponents,
        pageNumberBindings: [
          { pageId: 'cp04_decl_page', subPageNum: 1, stepIndex: 0, pageNumber: '1.01' },
        ],
        contractFileContents: { 'hci_common_l2_contract.v1.1.0.json': contractText },
        digest,
        generatorVersion: '1.0.0',
      });
      expect(buildEdited.manifest.bundleHash).not.toBe(buildBase.manifest.bundleHash);
    });
  });
});
