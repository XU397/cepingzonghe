import type { TaskDeclaration } from '../../shared/assembly/types.ts';

/**
 * HCI 四年级火车购票代表页任务声明（HCI-CP-04）。
 *
 * 本文件是购票代表页的唯一维护源：页面组装、页面事实、field/content
 * registry、合同包与目录均从该声明导出（npm run
 * export:hci-contract-package 后受 sync 测试保护）。
 *
 * 边界（票据 AC01/AC02）：
 * - 站点/路线/分段里程、车次表与筛选条件、计价键盘布局与数值规则均
 *   原样取自 g4 火车购票既有任务材料（Page05/Page10/Page11），本票只做
 *   共享适配，不重新设计测评、不新增地图平台或计算引擎；
 * - 三个机制各一个实例接入（地图路线 / 条件筛选 ×2 / 计价键盘），
 *   通过声明配置引用公共组件，互不串用；
 * - 必答规则沿用 g4 提交约束（里程为正数、至少选择一个车次、计算过程
 *   非空且总票价为正整数），未满足时提交被阻断并留痕 SUBMIT_ATTEMPT(blocked)；
 * - 本模块是隔离代表页，不注册进生产 submoduleRegistry。
 */
export const HCI_TICKETING_REPRESENTATIVE_TASK: TaskDeclaration = {
  moduleId: 'hci-ticketing-representative',
  moduleName: 'HCI 火车购票代表页',
  declarationVersion: '1.1.0',
  taskFamily: 'hci-ticketing-representative',
  pages: [
    {
      pageId: 'hci_ticketing_page',
      pageType: 'HCI_TICKETING_INTERACTION',
      order: 1,
      title: '火车购票代表页',
      instances: [
        {
          instanceId: 'inst_ticketing_intro',
          componentId: 'hci.content.block',
          fieldId: 'ticketing_intro_content',
          content: {
            title: '任务情景',
            body: '买火车票要考虑出发站、车次和票价：先在小明家附近的路线地图上查看 5 条路线并计算路线 1、路线 5 的路程；再从列车表中选出符合小明和妈妈要求的车次；最后用计价键盘列出三人总票价的计算过程并填写总票价。',
            materials: ['ticketing_scenario.png'],
          },
        },
        {
          instanceId: 'inst_route_map',
          componentId: 'hci.map.route',
          fieldId: 'field_route_map',
          questionText: '请依次查看 5 条路线，并计算路线 1、路线 5 的路程（km）',
          required: true,
          routeMap: {
            // g4 routeData.js STATIONS 原样（站点/坐标/核心标记）
            stations: [
              { stationId: 'nanchong_north', name: '南充北站', x: 10, y: 15, isCore: true },
              { stationId: 'nn_a', name: '北郊站A', x: 30, y: 20 },
              { stationId: 'nn_b', name: '北郊站B', x: 20, y: 40 },
              { stationId: 'xiaoming', name: '小明家', x: 50, y: 50, isCore: true },
              { stationId: 'nanchong', name: '南充站', x: 90, y: 85, isCore: true },
              { stationId: 'n1', name: '枢纽东', x: 80, y: 75 },
              { stationId: 'n2a', name: '东路站1', x: 75, y: 55 },
              { stationId: 'n3a', name: '东路站2', x: 62, y: 45 },
              { stationId: 'n2b', name: '南路站1', x: 68, y: 80 },
              { stationId: 'n3b', name: '南路站2', x: 55, y: 70 },
            ],
            // g4 routeData.js ROUTES 原样（路线/颜色/途经/分段/全程/可编辑标记）
            routes: [
              {
                routeId: 'route_1',
                name: '路线 1',
                color: '#F59E0B',
                path: ['nanchong_north', 'nn_a', 'xiaoming'],
                segments: [4.26, 3.64],
                totalDistance: 7.9,
                mileageEditable: true,
              },
              {
                routeId: 'route_2',
                name: '路线 2',
                color: '#10B981',
                path: ['nanchong_north', 'nn_b', 'xiaoming'],
                segments: [3.33, 5.32],
                totalDistance: 8.65,
              },
              {
                routeId: 'route_3',
                name: '路线 3',
                color: '#3B82F6',
                path: ['nanchong', 'n1', 'n2a', 'n3a', 'xiaoming'],
                segments: [2.3, 2.4, 3.0, 2.5],
                totalDistance: 10.2,
              },
              {
                routeId: 'route_4',
                name: '路线 4',
                color: '#8B5CF6',
                path: ['nanchong', 'n1', 'n2a', 'n3b', 'xiaoming'],
                segments: [2.3, 2.4, 2.93, 2.0],
                totalDistance: 9.63,
              },
              {
                routeId: 'route_5',
                name: '路线 5',
                color: '#EC4899',
                path: ['nanchong', 'n1', 'n2b', 'n3b', 'xiaoming'],
                segments: [2.3, 1.49, 2.09, 2.0],
                totalDistance: 7.88,
                mileageEditable: true,
              },
            ],
          },
        },
        {
          instanceId: 'inst_filter_all',
          componentId: 'hci.filter.condition',
          fieldId: 'field_filter_all',
          questionText: '请从列车表中选出符合小明和妈妈要求的车次（可多选）',
          required: true,
          filter: {
            columns: [
              { columnId: 'train_no', label: '车次' },
              { columnId: 'depart_arrive', label: '出发时间(到达时间)' },
              { columnId: 'duration', label: '乘车时长' },
              { columnId: 'first_class', label: '一等座票价(剩余票数)' },
              { columnId: 'second_class', label: '二等座票价(剩余票数)' },
            ],
            // g4 trainSchedules.js TRAIN_SCHEDULES 原样（5 车次；余票 0 显示"无"）
            items: [
              {
                itemId: 'train_c769',
                displayName: 'C769',
                columnValues: {
                  train_no: 'C769',
                  depart_arrive: '11:15 → 12:58',
                  duration: '1小时43分',
                  first_class: '96元 (2张)',
                  second_class: '60元 (无)',
                },
              },
              {
                itemId: 'train_d175',
                displayName: 'D175',
                columnValues: {
                  train_no: 'D175',
                  depart_arrive: '12:36 → 14:06',
                  duration: '1小时30分',
                  first_class: '148元 (5张)',
                  second_class: '112元 (1张)',
                },
              },
              {
                itemId: 'train_c751',
                displayName: 'C751',
                columnValues: {
                  train_no: 'C751',
                  depart_arrive: '14:38 → 16:25',
                  duration: '1小时47分',
                  first_class: '96元 (3张)',
                  second_class: '60元 (6张)',
                },
              },
              {
                itemId: 'train_c757',
                displayName: 'C757',
                columnValues: {
                  train_no: 'C757',
                  depart_arrive: '16:36 → 18:13',
                  duration: '1小时37分',
                  first_class: '96元 (1张)',
                  second_class: '60元 (1张)',
                },
              },
              {
                itemId: 'train_d163',
                displayName: 'D163',
                columnValues: {
                  train_no: 'D163',
                  depart_arrive: '18:16 → 19:50',
                  duration: '1小时34分',
                  first_class: '148元 (12张)',
                  second_class: '112元 (8张)',
                },
              },
            ],
            // g4 Page10 既有条件材料（小明约束 + 妈妈提醒）原义
            conditions: [
              '小明：出发时间在11时后',
              '小明：乘车时长在2小时内',
              '妈妈：3张车票为同一车次',
              '妈妈：到达时间在18时30分前',
            ],
          },
        },
        {
          instanceId: 'inst_filter_final',
          componentId: 'hci.filter.condition',
          fieldId: 'field_filter_final',
          questionText: '请为小明推荐一个合适的车次（点亮车次前的星标）',
          required: true,
          filter: {
            columns: [
              { columnId: 'train_no', label: '车次' },
              { columnId: 'depart_arrive', label: '出发时间(到达时间)' },
              { columnId: 'duration', label: '乘车时长' },
              { columnId: 'first_class', label: '一等座票价(剩余票数)' },
              { columnId: 'second_class', label: '二等座票价(剩余票数)' },
            ],
            // g4 Page11 FILTERED_TRAINS（符合小明和妈妈要求的 2 车次）
            items: [
              {
                itemId: 'train_d175',
                displayName: 'D175',
                columnValues: {
                  train_no: 'D175',
                  depart_arrive: '12:36 → 14:06',
                  duration: '1小时30分',
                  first_class: '148元 (5张)',
                  second_class: '112元 (1张)',
                },
              },
              {
                itemId: 'train_c751',
                displayName: 'C751',
                columnValues: {
                  train_no: 'C751',
                  depart_arrive: '14:38 → 16:25',
                  duration: '1小时47分',
                  first_class: '96元 (3张)',
                  second_class: '60元 (6张)',
                },
              },
            ],
            conditions: ['以下为符合小明和妈妈要求的列车信息'],
            // F1 修复轮：g4 Page11 推荐车次为单值语义（recommendedTrain）——
            // 选另一车次替换、重复点击当前车次保持选中、无取消路径
            selectionMode: 'single',
          },
        },
        {
          instanceId: 'inst_pricing',
          componentId: 'hci.pricing.keyboard',
          fieldId: 'field_pricing',
          questionText: '请用键盘列出三人总票价的计算过程，并填写总票价',
          required: true,
          pricing: {
            // 默认布局 = g4 计价键盘原布局；此处显式留空对象以声明使用默认
          },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_mileage_positive_number',
          description:
            '路线 1、路线 5 的路程需填写正数（g4 Page05 isPositiveNumber 语义：非空、可解析为有限数且大于 0），未满足时提交阻断',
          sourceInstanceId: 'inst_route_map',
        },
        {
          kind: 'constraint',
          id: 'fact_filter_at_least_one',
          description:
            '车次筛选与推荐车次均需至少选择一个条目（g4 Page10/11 提交约束），未满足时提交阻断',
          sourceInstanceId: 'inst_filter_all',
        },
        {
          kind: 'constraint',
          id: 'fact_pricing_total_rule',
          description:
            '计算过程需非空，总票价需为正整数（g4 Page11 parseInt 语义）；计价规则：爸爸妈妈为全价成人票、小明为半价儿童票，计算由学生完成，组件不判断对错',
          sourceInstanceId: 'inst_pricing',
        },
        {
          kind: 'material',
          id: 'fact_route_map_materials',
          description:
            '地图站点坐标、路线途经、分段里程与全程里程均为任务材料（原样取自 g4 routeData），地图上不展示未选中路线的分段标签',
          sourceInstanceId: 'inst_route_map',
        },
        {
          kind: 'system_feedback',
          id: 'fact_filter_no_match_computing',
          description:
            '筛选条件仅为任务材料展示：哪些车次符合条件由学生判断并点亮，组件不做匹配计算、不提示对错',
        },
      ],
    },
  ],
  contractRefs: [
    {
      contractId: 'hci-common-l2-contract',
      version: '1.1.0',
      relationship: 'inherits',
    },
  ],
  source: {
    repo: 'cp',
    path: 'src/submodules/hci-ticketing-representative/declaration.ts',
  },
};
