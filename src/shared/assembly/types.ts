/**
 * HCI 声明式任务组装模型（HCI-CP-01）。
 *
 * 本文件是"组件声明 + 任务组装声明"的唯一维护源类型定义：
 * - 组件声明描述公共交互能力的身份、配置、事件与采集边界；
 * - 任务组装声明引用组件实例、素材、字段/答案绑定与页面事实；
 * - 目录、页面事实、field/content registry 与合同包均从同一声明导出。
 *
 * 约束（承接需求 2026-10-07-hci-submodule-standardization-refactor spec 第一节）：
 * - 实例身份在页面内唯一，事件和答案可定位到实例；
 * - 稳定逻辑 pageId 与提交页码（pageNum）是不同概念，页码由 mapping/helper 生成；
 * - 组件不携带任务计算模型，主题内容进入声明配置而非组件实现。
 */

export type InteractiveComponentKind =
  | 'content'
  | 'single_choice'
  | 'multi_choice'
  | 'text_input'
  | 'experiment'
  | 'timeline_plan'
  | 'route_map'
  | 'condition_filter'
  | 'pricing_input';

export type TraceEventActor = 'student' | 'system';

export interface ComponentEventCapability {
  /** L2 事件类型（来自共同 L2 合同的事件集） */
  eventType: string;
  /** 何时机采（可读说明，供白盒目录展示） */
  whenToEmit: string;
  /** 事件归属：学生操作或系统呈现 */
  actor: TraceEventActor;
  /** value 结构的可读描述（字段名 → 含义） */
  valueShape?: Record<string, string>;
}

export interface ComponentDeclaration {
  /** 稳定组件 ID，如 hci.text.input */
  componentId: string;
  componentKind: InteractiveComponentKind;
  /** 组件声明自身版本（语义化版本） */
  version: string;
  displayName: string;
  /** 同源可读说明：白盒目录正文来源 */
  description: string;
  /** 支持的配置键 */
  configKeys: string[];
  /** 值与事件结构的可读说明 */
  valueStructure: string;
  /** 组件可发出的事件与采集边界说明 */
  events: ComponentEventCapability[];
  /** 采集边界（合并粒度、收尾时机、禁止逐字/逐帧等） */
  collectionBoundary: string;
}

export interface ChoiceOptionDeclaration {
  /** 稳定选项 ID（进入 field/content registry，不随文案变化） */
  optionId: string;
  /** 展示文案（主题内容，随任务声明版本化） */
  label: string;
}

export interface ContentBlockPayload {
  title?: string;
  body: string;
  /** 引用的素材（图片/图表等），进入页面事实 materials */
  materials?: string[];
}

/**
 * 实例呈现约束声明（HCI-CP-05 F3；CP-06 扩展 runLabel）：多行/行数/
 * 字数上限与实验运行按钮文案。全部可选；出现即结构校验。
 */
export interface InstancePresentationDeclaration {
  /** 多行文本（textarea）；默认单行 */
  multiline?: boolean;
  /** multiline 时的可视行数（正整数） */
  rows?: number;
  /** 浏览器级最大长度（正整数；任务原有字数上限规则） */
  maxLength?: number;
  /**
   * 实验运行按钮文案（非空字符串；HCI-CP-06 蜂蜜迁移扩展）。
   * 任务原有按钮文字是任务内容的一部分（蜂蜜原面板为"计时开始"，
   * 共享默认为"开始实验"）——变更必须升 declarationVersion 并被
   * sync 捕获。仅影响呈现，不改变采集语义（EXECUTE_EXP 事件结构
   * 与按钮文案无关）。
   */
  runLabel?: string;
}

/** 实例可见/可操作条件（C01 声明能力；深度语义由消费票扩展） */
export interface InstanceConditionDeclaration {
  /** 条件类型（非空标识；语义解释归任务族/消费方） */
  type: string;
  [key: string]: unknown;
}

/** 实例间关系声明（C01；出现即校验目标实例存在） */
export interface InstanceRelationDeclaration {
  /** 关系类型（非空标识） */
  kind: string;
  /** 指向同页实例 ID */
  toInstanceId: string;
  [key: string]: unknown;
}

/**
 * 实验模型引用（HCI-CP-02）：声明只携带任务模型身份，
 * 参数定义/计算/结果渲染的实现归任务侧代码（见 src/shared/experiment）。
 */
export interface ExperimentModelReference {
  /** 任务模型稳定 ID（任务侧模型目录键） */
  modelId: string;
  /** 任务模型语义化版本 */
  modelVersion: string;
}

/**
 * 时间线活动项声明（HCI-CP-03）：活动身份、文案与时长来自任务配置
 * （沿用 g4 火车购票既有任务规则），共享组件不重新设计测评。
 */
export interface TimelineItemDeclaration {
  /** 活动稳定 ID（进入拖拽事件 item_id） */
  itemId: string;
  /** 展示文案 */
  label: string;
  /** 活动时长（分钟，正整数；进入结构化答案与串行/并行关系推导） */
  durationMinutes: number;
  /** 调色板展示序号（从 1 起） */
  orderIndex: number;
}

/**
 * 时间线并行轨道声明（HCI-CP-03）：同轨道按时间先后为串行安排，
 * 跨轨道时间重叠的活动中的一段即为并行（g4 主线/副线同构）。
 */
export interface TimelineTrackDeclaration {
  /** 轨道稳定 ID */
  trackId: string;
  /** 展示文案 */
  label: string;
}

/**
 * 时间线方案配置（HCI-CP-03）：一个实例 = 一套独立时间安排（方案）。
 * 活动集合与轨道集合由任务声明提供，共享组件只负责拖放编排与采集。
 */
export interface TimelinePlanDeclaration {
  items: TimelineItemDeclaration[];
  tracks: TimelineTrackDeclaration[];
}

/**
 * 地图路线站点声明（HCI-CP-04）：站点身份与地图位置来自任务配置
 * （沿用 g4 火车购票既有站点/路线材料），共享组件只做展示与选择。
 */
export interface RouteMapStationDeclaration {
  /** 站点稳定 ID */
  stationId: string;
  /** 展示名称（核心站点展示标签） */
  name: string;
  /** 地图百分比坐标（0-100） */
  x: number;
  y: number;
  /** 是否核心站点（展示名称标签；默认 false） */
  isCore?: boolean;
}

/**
 * 地图路线声明（HCI-CP-04）：路线身份、途经站点、分段里程与全程里程
 * 均为任务材料；mileageEditable 标记学生需要计算并填写里程的路线，
 * 其余路线直接展示 totalDistance。
 */
export interface RouteMapRouteDeclaration {
  /** 路线稳定 ID（进入 SELECT_ANSWER option 注册） */
  routeId: string;
  /** 展示名称 */
  name: string;
  /** 路线高亮色（可选，默认主题色） */
  color?: string;
  /** 途经站点 ID 序列（至少两站，相邻两站为一段） */
  path: string[];
  /** 各段里程（km，正数；长度必须等于 path.length - 1） */
  segments: number[];
  /** 全程里程（km，正数；任务规则事实，非学生输入） */
  totalDistance: number;
  /** 是否学生填写里程（默认 false；true 时表格内为输入框） */
  mileageEditable?: boolean;
}

/**
 * 地图路线配置（HCI-CP-04）：route_map 组件必填，其他组件禁止携带。
 */
export interface RouteMapDeclaration {
  stations: RouteMapStationDeclaration[];
  routes: RouteMapRouteDeclaration[];
}

/**
 * 条件筛选列声明（HCI-CP-04）：结果表格的列顺序与表头文案。
 */
export interface ConditionFilterColumnDeclaration {
  columnId: string;
  label: string;
}

/**
 * 条件筛选条目声明（HCI-CP-04）：候选条目是任务材料，
 * 是否符合条件由学生判断（组件不计算匹配，只采集点亮/取消）。
 */
export interface ConditionFilterItemDeclaration {
  /** 条目稳定 ID（进入 CHECKBOX_TOGGLE option 注册） */
  itemId: string;
  /** 展示名（事件元数据与选项注册 label） */
  displayName: string;
  /** 各列展示值（列 ID → 展示文本） */
  columnValues: Record<string, string>;
}

/**
 * 条件筛选配置（HCI-CP-04）：condition_filter 组件必填，其他组件禁止携带。
 * conditions 为任务提供的筛选条件材料（组件只展示，不解释、不计算匹配）。
 * selectionMode 选择模式（F1 修复轮）：
 * - 'multiple'（默认）：多选，g4 Page10 车票筛选语义（点亮/取消，CHECKBOX_TOGGLE）；
 * - 'single'：单选，g4 Page11 推荐车次语义（选另一条目替换、重复点击当前
 *   条目保持选中，SELECT_ANSWER）；单选无取消路径（与 g4 Page11 一致）。
 */
export interface ConditionFilterDeclaration {
  columns: ConditionFilterColumnDeclaration[];
  items: ConditionFilterItemDeclaration[];
  /** 筛选条件材料（可选；每条为非空字符串） */
  conditions?: string[];
  /** 选择模式（可选，默认 'multiple'） */
  selectionMode?: 'single' | 'multiple';
  /**
   * 呈现层 aria 模板（HCI-CP-10 修复轮 F2，可选覆盖；默认值供未声明模块）：
   * 点亮星标按钮 aria-label 模板，须含 {itemId} 占位符（默认"选择条目 {itemId}"）。
   * 声明后该文案成为任务身份的一部分（变更须升 declarationVersion）。
   */
  selectAriaLabel?: string;
  /** 取消星标按钮 aria-label 模板，须含 {itemId}（默认"取消选择条目 {itemId}"；single 模式不消费） */
  unselectAriaLabel?: string;
  /** 星标列列头 aria-label（默认"选择"） */
  selectionColumnAriaLabel?: string;
}

/**
 * 计价键盘配置（HCI-CP-04）：pricing_input 组件可选覆盖，其他组件禁止携带。
 * 默认沿用 g4 车票计价键盘原布局与"按键追加、回车换行"规则。
 */
export interface PricingKeyboardDeclaration {
  /** 键盘布局（可选覆盖；每行为按键文本数组） */
  layout?: string[][];
  /** 总价输入标签（默认"总票价"） */
  totalLabel?: string;
  /** 总价单位（默认"元"） */
  unitLabel?: string;
  /**
   * 呈现层 aria/占位模板（HCI-CP-10 修复轮 F2，可选覆盖；默认值供未声明模块）：
   * keyAriaLabel 为键盘按键 aria-label 模板，须含 {key} 占位符
   * （默认"按键 {key}"）；calcPlaceholder 为计算过程空态占位文本
   * （默认"请在此处输入你的回答。"）。声明后这些文案成为任务身份的
   * 一部分（变更须升 declarationVersion）。
   */
  keyAriaLabel?: string;
  calcPlaceholder?: string;
}

/** g4 车票计价键盘原布局（Page11 VirtualKeyboard 唯一来源语义） */
export const DEFAULT_PRICING_KEYBOARD_LAYOUT: readonly (readonly string[])[] = [
  ['0', '6', '+'],
  ['1', '7', '-'],
  ['2', '8', '×'],
  ['3', '9', '÷'],
  ['4', '.', '='],
  ['5', '↵'],
];

/** route_map 实例的可编辑里程子字段 ID（进入 field registry 与 TEXT 事件 field_id） */
export const routeMileageFieldId = (fieldId: string, routeId: string): string =>
  `${fieldId}__mileage_${routeId}`;

/** pricing_input 实例的计算过程子字段 ID */
export const pricingCalcFieldId = (fieldId: string): string => `${fieldId}__calc_process`;

/** pricing_input 实例的总价输入子字段 ID */
export const pricingTotalFieldId = (fieldId: string): string => `${fieldId}__total_price`;

export interface InstanceDeclaration {
  /** 页内唯一实例 ID；事件与答案按它定位 */
  instanceId: string;
  /** 引用的组件声明 */
  componentId: string;
  /** 页内唯一稳定字段 ID（进入任务 field registry 与 trace field_id） */
  fieldId: string;
  /** 答案绑定：完整题干文本（answerList targetElement 来源） */
  questionText?: string;
  required?: boolean;
  /** content 组件内容 */
  content?: ContentBlockPayload;
  /** 选择类组件选项 */
  options?: ChoiceOptionDeclaration[];
  /** 文本组件占位提示 */
  placeholder?: string;
  /** 文本输入初始值（恢复场景用，默认空） */
  initialText?: string;
  /**
   * 呈现约束（HCI-CP-05 F3）：任务原有的输入形态/字数上限等运行时
   * 约束（如 banana Q1 多行 200 字、Q4 六字段多行）。进声明的意义：
   * 这些约束是任务内容的一部分——变更必须升 declarationVersion 并被
   * sync 捕获（不得只改页面运行时代码）。组件呈现层消费，不改变
   * 采集语义与值结构。
   */
  presentation?: InstancePresentationDeclaration;
  /** 可见条件（可选；出现即校验结构） */
  visibleWhen?: InstanceConditionDeclaration;
  /** 可操作条件（可选；出现即校验结构） */
  enabledWhen?: InstanceConditionDeclaration;
  /** 实例关系（可选；出现即校验目标实例存在于同页） */
  relations?: InstanceRelationDeclaration[];
  /** 实验模型引用（experiment 组件必填；其他组件禁止携带） */
  experimentModel?: ExperimentModelReference;
  /** 时间线方案配置（timeline_plan 组件必填；其他组件禁止携带） */
  timeline?: TimelinePlanDeclaration;
  /** 地图路线配置（route_map 组件必填；其他组件禁止携带） */
  routeMap?: RouteMapDeclaration;
  /** 条件筛选配置（condition_filter 组件必填；其他组件禁止携带） */
  filter?: ConditionFilterDeclaration;
  /** 计价键盘配置（pricing_input 组件可选覆盖；其他组件禁止携带） */
  pricing?: PricingKeyboardDeclaration;
}

export type PageFactKind =
  | 'material'
  | 'actionable_object'
  | 'constraint'
  | 'system_feedback';

export interface PageFactEntry {
  kind: PageFactKind;
  /** 页内唯一事实 ID */
  id: string;
  /** 事实描述（人可读，不填造事实时由声明缺失体现） */
  description: string;
  /** 事实来源实例（可追溯） */
  sourceInstanceId?: string;
}

export interface PageDeclaration {
  /** 稳定逻辑页 ID；必须与提交页码（如 1.01）区分，禁止使用页码形态 */
  pageId: string;
  /** 任务族内声明的页面类型（科学探究 13 页族必须沿用 KB canonical 8 种 page_type） */
  pageType: string;
  /** 任务内逻辑顺序（从 1 起、唯一且递增） */
  order: number;
  title: string;
  instances: InstanceDeclaration[];
  facts: PageFactEntry[];
}

export type ContractRelationship = 'inherits' | 'extends' | 'consumes';

export interface ContractReference {
  contractId: string;
  version: string;
  relationship: ContractRelationship;
}

export interface TaskDeclarationSource {
  repo: string;
  /** 声明文件在仓库内的路径（来源可追溯） */
  path: string;
}

export interface TaskDeclaration {
  /** 稳定模块 ID */
  moduleId: string;
  moduleName: string;
  /** 声明内容版本（内容变化必须升版） */
  declarationVersion: string;
  /** 任务族标识（决定绑定的 page_type 集与规则边界） */
  taskFamily: string;
  pages: PageDeclaration[];
  /** 绑定的 L2 合同（至少一条） */
  contractRefs: ContractReference[];
  source: TaskDeclarationSource;
}

export interface DeclarationValidationResult {
  ok: boolean;
  errors: string[];
}

/** 形如 "1.01"/"2.10" 的提交页码形态，逻辑 pageId 不得使用 */
export const SUBMISSION_PAGE_NUMBER_PATTERN = /^\d+\.\d{2}$/;
