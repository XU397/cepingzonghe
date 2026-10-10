import { describe, expect, it } from 'vitest';
import { validateTaskDeclaration } from '@shared/assembly/validateTaskDeclaration';
import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import { buildTaskFieldRegistry } from '@shared/assembly/export/taskRegistry';
import {
  pricingCalcFieldId,
  pricingTotalFieldId,
  routeMileageFieldId,
} from '@shared/assembly/types';
import { HCI_TICKETING_REPRESENTATIVE_TASK } from '../declaration';
// 只读消费 g4 既有任务材料做保真断言（AC01/AC02：提取语义、不改 g4 源）
import { ROUTES, STATIONS } from '../../g4-experiment/constants/routeData.js';
import { TRAIN_SCHEDULES } from '../../g4-experiment/constants/trainSchedules.js';

/**
 * HCI-CP-04 S3：购票代表页声明有效性 + g4 材料保真。
 *
 * 站点/路线/里程、车次表材料必须与 g4 既有任务数据一致（原样迁移，
 * 不重新设计测评）；派生子字段（里程/计算过程/总价）进入 registry。
 */

const digest = (value: string) =>
  Array.from(value).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 11).toString(16);

const page = HCI_TICKETING_REPRESENTATIVE_TASK.pages[0];

const findInstance = (instanceId: string) =>
  page.instances.find(instance => instance.instanceId === instanceId)!;

describe('ticketing representative declaration (HCI-CP-04 S3)', () => {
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
    expect(registry.pages.hci_ticketing_page.required_fields.sort()).toEqual([
      'field_filter_all',
      'field_filter_final',
      'field_pricing',
      'field_route_map',
    ]);
  });
});
