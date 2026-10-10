import { createHash } from 'node:crypto';
import { readContractTextNormalized } from '../export/contractText';
import { buildContractPackage, assertNoSameVersionContentDrift } from '../export/contractPackage';
import { BUILTIN_COMPONENT_DECLARATIONS } from '../builtinComponentDeclarations';
import { validateTaskDeclaration } from '../validateTaskDeclaration';
import { buildTaskFieldRegistry } from '../export/taskRegistry';
import {
  pricingCalcFieldId,
  pricingTotalFieldId,
  routeMileageFieldId,
} from '../types';
import { encodeCompositePageNum } from '@shared/utils/pageMapping';
import { HCI_TICKETING_REPRESENTATIVE_TASK } from '@submodules/hci-ticketing-representative/declaration';
import { PAGE_CONFIGS } from '@submodules/hci-ticketing-representative/mapping';
import runtimeArtifacts from '@submodules/hci-ticketing-representative/generated/task-contract-artifacts.json';
import committedFieldRegistry from '@submodules/hci-ticketing-representative/generated/field-registry.json';
import committedContentRegistry from '@submodules/hci-ticketing-representative/generated/content-registry.json';
// 只读消费 g4 既有任务材料做保真断言（AC01/AC02：提取语义、不改 g4 源）
import { ROUTES, STATIONS } from '@submodules/g4-experiment/constants/routeData.js';
import { TRAIN_SCHEDULES } from '@submodules/g4-experiment/constants/trainSchedules.js';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * HCI-CP-04：购票代表模块的声明有效性、g4 材料保真与产物同步保护。
 *
 * （声明测试与同步测试合并为单文件：降低全量并行时的环境数量，
 *  缓解既有 banana 时敏用例的并行满载偶发——见票报告未解项。）
 *
 * 本文件不运行真实导出命令（vitest 文件级并行与命令路径测试会互踩
 * generated/，CP-02 教训）；命令路径由 representativeContractPackageSync
 * 文件串行覆盖。本文件负责购票模块的内存重建一致性：
 * - 声明通过结构校验；站点/路线/里程、车次表材料与 g4 既有任务数据一致
 *   （原样迁移，不重新设计测评）；
 * - 提交进仓的 runtime artifacts 与声明内存重建一致（防第二套副本漂移）；
 * - 同版本不同内容（改声明不升版）被 assertNoSameVersionContentDrift 拒绝；
 * - 三个机制的组件进入该任务组件目录且实例携带任务材料配置。
 */
const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

const REPO_ROOT = path.resolve(process.cwd());
const CONTRACT_FILE_NAME = 'hci_common_l2_contract.v1.1.0.json';
const CONTRACT_PATH = path.join(
  REPO_ROOT,
  'src/shared/services/submission/trace/contracts',
  CONTRACT_FILE_NAME
);

const TICKETING_PAGE = HCI_TICKETING_REPRESENTATIVE_TASK.pages[0];

const findInstance = (instanceId: string) =>
  TICKETING_PAGE.instances.find(instance => instance.instanceId === instanceId)!;

describe('ticketing representative declaration validity and g4 material fidelity (HCI-CP-04)', () => {
  it('passes declaration validation against builtin component declarations', () => {
    const result = validateTaskDeclaration(
      HCI_TICKETING_REPRESENTATIVE_TASK,
      BUILTIN_COMPONENT_DECLARATIONS
    );
    expect(result.errors).toEqual([]);
  });

  it('keeps route map materials identical to g4 routeData (stations and routes)', () => {
    const routeMap = findInstance('inst_route_map').routeMap!;

    expect(
      routeMap.stations.map(station => ({
        stationId: station.stationId,
        name: station.name,
        x: station.x,
        y: station.y,
        isCore: station.isCore === true,
      }))
    ).toEqual(
      STATIONS.map((station: { id: string; name: string; x: number; y: number; isCore: boolean }) => ({
        stationId: station.id,
        name: station.name,
        x: station.x,
        y: station.y,
        isCore: station.isCore === true,
      }))
    );

    expect(
      routeMap.routes.map(route => ({
        routeId: route.routeId,
        name: route.name,
        color: route.color,
        path: route.path,
        segments: route.segments,
        totalDistance: route.totalDistance,
        mileageEditable: route.mileageEditable === true,
      }))
    ).toEqual(
      ROUTES.map(
        (route: {
          id: number;
          name: string;
          color: string;
          path: string[];
          segments: number[];
          totalDistance: number;
          isEditable: boolean;
        }) => ({
          routeId: `route_${route.id}`,
          name: route.name,
          color: route.color,
          path: route.path,
          segments: route.segments,
          totalDistance: route.totalDistance,
          mileageEditable: route.isEditable === true,
        })
      )
    );
  });

  it('keeps train schedule materials identical to g4 trainSchedules (5 trains, g4 formatting)', () => {
    const filterAll = findInstance('inst_filter_all').filter!;
    expect(filterAll.items).toHaveLength(TRAIN_SCHEDULES.length);
    filterAll.items.forEach((item, index) => {
      const train = TRAIN_SCHEDULES[index] as {
        trainNo: string;
        departure: string;
        arrival: string;
        duration: string;
        adultPrice: number;
        adultSeats: number;
        studentPrice: number;
        studentSeats: number;
      };
      expect(item.itemId).toBe(`train_${train.trainNo.toLowerCase()}`);
      expect(item.displayName).toBe(train.trainNo);
      expect(item.columnValues).toEqual({
        train_no: train.trainNo,
        depart_arrive: `${train.departure} → ${train.arrival}`,
        duration: train.duration,
        first_class: `${train.adultPrice}元 (${train.adultSeats > 0 ? `${train.adultSeats}张` : '无'})`,
        second_class: `${train.studentPrice}元 (${train.studentSeats > 0 ? `${train.studentSeats}张` : '无'})`,
      });
    });
    // g4 Page10 条件材料原义（小明约束 + 妈妈提醒）
    expect(filterAll.conditions).toEqual([
      '小明：出发时间在11时后',
      '小明：乘车时长在2小时内',
      '妈妈：3张车票为同一车次',
      '妈妈：到达时间在18时30分前',
    ]);
  });

  it('mirrors g4 Page11 filtered trains for the final recommendation filter', () => {
    const filterFinal = findInstance('inst_filter_final').filter!;
    expect(filterFinal.items.map(item => item.itemId)).toEqual([
      'train_d175',
      'train_c751',
    ]);
  });

  it('derives registry fields with route options, mileage and pricing sub-fields', () => {
    const registry = buildTaskFieldRegistry(
      HCI_TICKETING_REPRESENTATIVE_TASK,
      BUILTIN_COMPONENT_DECLARATIONS,
      digest
    );
    const fields = registry.pages.hci_ticketing_page.fields;
    expect(Object.keys(fields.field_route_map.options || {}).sort()).toEqual([
      'route_1',
      'route_2',
      'route_3',
      'route_4',
      'route_5',
    ]);
    expect(fields[routeMileageFieldId('field_route_map', 'route_1')].field_role).toBe(
      'route_mileage_input'
    );
    expect(fields[routeMileageFieldId('field_route_map', 'route_5')].field_role).toBe(
      'route_mileage_input'
    );
    expect(fields[routeMileageFieldId('field_route_map', 'route_2')]).toBeUndefined();
    expect(
      Object.keys(fields.field_filter_all.options || {}).sort()
    ).toEqual(['train_c751', 'train_c757', 'train_c769', 'train_d163', 'train_d175']);
    expect(fields[pricingCalcFieldId('field_pricing')].field_role).toBe('pricing_calc_input');
    expect(fields[pricingTotalFieldId('field_pricing')].field_role).toBe('pricing_total_input');
    expect(registry.pages.hci_ticketing_page.required_fields.slice().sort()).toEqual([
      'field_filter_all',
      'field_filter_final',
      'field_pricing',
      'field_route_map',
    ]);
  });
});

const buildTicketingPackage = async () => {
  const contractText = await readContractTextNormalized(CONTRACT_PATH);
  const pageNumberBindings = HCI_TICKETING_REPRESENTATIVE_TASK.pages.map(page => {
    const config = PAGE_CONFIGS.find(item => item.pageId === page.pageId);
    if (!config) {
      throw new Error(`页面 ${page.pageId} 缺少 mapping 提交页码绑定`);
    }
    return {
      pageId: page.pageId,
      subPageNum: config.subPageNum,
      stepIndex: config.stepIndex,
      pageNumber: encodeCompositePageNum(config.stepIndex + 1, config.subPageNum),
    };
  });
  return buildContractPackage({
    task: HCI_TICKETING_REPRESENTATIVE_TASK,
    components: BUILTIN_COMPONENT_DECLARATIONS,
    pageNumberBindings,
    contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
    digest,
    generatorVersion: '1.0.0',
  });
};

describe('hci ticketing representative contract package sync (declaration = artifacts)', () => {
  it('keeps the committed runtime artifacts in sync with the declaration', async () => {
    const build = await buildTicketingPackage();
    const fieldRegistry = build.files['field-registry.json'] as Record<string, string>;
    const contentRegistry = build.files['content-registry.json'] as Record<string, string>;

    expect(runtimeArtifacts.bundleHash).toBe(build.manifest.bundleHash);
    expect(runtimeArtifacts.declarationVersion).toBe(build.manifest.declarationVersion);
    expect(runtimeArtifacts.fieldRegistryVersion).toBe(fieldRegistry.registry_version);
    expect(runtimeArtifacts.fieldRegistryHash).toBe(fieldRegistry.registry_hash);
    expect(runtimeArtifacts.contentRegistryVersion).toBe(contentRegistry.registry_version);
    expect(runtimeArtifacts.contentRegistryHash).toBe(contentRegistry.registry_hash);
    expect(runtimeArtifacts.schemaVersionLiteral).toBe('hci-common-l2-contract-1.1.0');

    expect(committedFieldRegistry).toEqual(fieldRegistry);
    expect(committedContentRegistry).toEqual(contentRegistry);
  });

  it('exports the three mechanism components and per-instance task materials in the package', async () => {
    const build = await buildTicketingPackage();
    const catalog = build.files['component-catalog.json'] as {
      components: Array<{ componentId: string; usage: { instanceCount: number } }>;
    };
    const routeComponent = catalog.components.find(
      component => component.componentId === 'hci.map.route'
    );
    expect(routeComponent).toBeDefined();
    expect(routeComponent!.usage.instanceCount).toBe(1);
    const filterComponent = catalog.components.find(
      component => component.componentId === 'hci.filter.condition'
    );
    expect(filterComponent).toBeDefined();
    expect(filterComponent!.usage.instanceCount).toBe(2);
    const pricingComponent = catalog.components.find(
      component => component.componentId === 'hci.pricing.keyboard'
    );
    expect(pricingComponent).toBeDefined();
    expect(pricingComponent!.usage.instanceCount).toBe(1);

    const manifest = build.files['task-manifest.json'] as {
      pages: Array<{ instances: Array<Record<string, unknown>> }>;
    };
    const instances = manifest.pages[0].instances;

    // AC01：站点/路线/里程材料随包发布（g4 routeData 原样）
    const routeInstance = instances.find(instance => instance.instance_id === 'inst_route_map');
    const routeMap = routeInstance!.route_map as {
      stations: Array<{ stationId: string }>;
      routes: Array<{ routeId: string; totalDistance: number; mileageEditable?: boolean }>;
    };
    expect(routeMap.stations).toHaveLength(10);
    expect(routeMap.routes.map(route => route.totalDistance)).toEqual([
      7.9, 8.65, 10.2, 9.63, 7.88,
    ]);
    expect(
      routeMap.routes.filter(route => route.mileageEditable).map(route => route.routeId)
    ).toEqual(['route_1', 'route_5']);

    // AC01：车次筛选材料随包发布（5 车次 + 2 车次与条件材料）；
    // F1：推荐车次实例携带 selection_mode=single（g4 Page11 单选语义）
    const filterAll = instances.find(instance => instance.instance_id === 'inst_filter_all');
    const filterAllConfig = filterAll!.filter as {
      items: Array<{ itemId: string }>;
      conditions: string[];
      selection_mode?: string;
    };
    expect(filterAllConfig.items.map(item => item.itemId)).toEqual([
      'train_c769',
      'train_d175',
      'train_c751',
      'train_c757',
      'train_d163',
    ]);
    expect(filterAllConfig.conditions).toHaveLength(4);
    expect(filterAllConfig.selection_mode).toBeUndefined();
    const filterFinal = instances.find(instance => instance.instance_id === 'inst_filter_final');
    expect(filterFinal!.filter).toMatchObject({
      selection_mode: 'single',
      items: [{ itemId: 'train_d175' }, { itemId: 'train_c751' }],
    });

    // 计价配置随包发布（默认布局声明）
    const pricingInstance = instances.find(instance => instance.instance_id === 'inst_pricing');
    expect(pricingInstance!.pricing).toEqual({});
  });

  it('fails when declaration content drifts without regeneration (negative guard)', async () => {
    const current = await buildTicketingPackage();
    const driftedTask = {
      ...HCI_TICKETING_REPRESENTATIVE_TASK,
      pages: HCI_TICKETING_REPRESENTATIVE_TASK.pages.map(page => ({
        ...page,
        instances: page.instances.map(instance =>
          instance.instanceId === 'inst_route_map'
            ? {
                ...instance,
                routeMap: {
                  ...instance.routeMap!,
                  routes: instance.routeMap!.routes.map(route =>
                    route.routeId === 'route_5'
                      ? { ...route, totalDistance: 7.89 }
                      : route
                  ),
                },
              }
            : instance
        ),
      })),
    };
    const contractText = await readContractTextNormalized(CONTRACT_PATH);
    const drifted = buildContractPackage({
      task: driftedTask,
      components: BUILTIN_COMPONENT_DECLARATIONS,
      pageNumberBindings: current.manifest.pageNumberBindings,
      contractFileContents: { [CONTRACT_FILE_NAME]: contractText },
      digest,
      generatorVersion: '1.0.0',
    });
    expect(() => assertNoSameVersionContentDrift(current.manifest, drifted.manifest)).toThrow(
      /同版本不同内容/
    );
  });
});
