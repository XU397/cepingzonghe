import type { TaskDeclaration } from '@shared/assembly/types.ts';
import { PAGE_CONFIGS } from './mapping.ts';

/**
 * 蒸馒头任务声明（HCI-CP-07，第三个真实模块迁移，形态承接 CP-05
 * banana / CP-06 honey）。
 *
 * 本文件是 g7-experiment 的同源组装配置唯一维护源：页面结构、字段/
 * 选项/素材身份、实验模型引用与页面事实均从本声明导出（field/content
 * registry、合同包由导出命令生成并受 sync 测试保护）；页面实现消费
 * 本声明渲染（共享交互组件 + 蒸馒头专有部件），不再各自维护题干/
 * 选项/正文常量。
 *
 * 迁移纪律（票据 AC01/AC02/AC04）：
 * - 13 个映射页 = 1 注意事项页 + 12 个科学探究流程页；流程页
 *   standardPageId/pageType 与 TRACE_PAGE_CONFIGS 同源（KB canonical
 *   13 页族）。
 * - HCI-CP-13（1.3.0 升版）：pageType 自 KB canonical 拓扑名（A1_NOTICE/
 *   A1_FLOW/B1…/E1 族）改为非保留页型名 BUN_<拓扑语义>（1:1 映射，零
 *   语义损失）。原因：BE-02 冻结保留集 HciStage1Algorithm.java:36-41
 *   拒绝 science-inquiry v2.2 固定拓扑名（复用 → 真实页全部
 *   ALGORITHM_PAGE_MISMATCH，BE-08 发现 1）；用户 2026-10-13 终裁选项 A
 *   （CP 升版包改名，BE-02 保留名契约不动）。命名遵循代表模块包
 *   HCI_、G4_ 前缀形态；KB canonical 族拓扑词汇保留在语义段。
 * - HCI-CP-14（1.3.1 升版）：page_12_solution_selection 补
 *   inst_plan_table（fieldId=plan_table）——BE-11 发现 3：运行时方案
 *   表格事件（ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW，field_id=
 *   plan_table）此前未进 registry 声明，backend Stage1 未知标识符
 *   fail-closed；banana/honey 同位页均已有该声明。
 * - **蒸馒头拓扑差异：page_12_solution_selection 是末页兼任务出口
 *   （提交成功即 Flow 999），没有独立 task_finish 页**——不得按
 *   banana/honey 的 14 页拓扑补纯完成页。
 * - 题干、素材、页序、必答与实验次数规则原样保留：D1 自由实验页必做
 *   1 次"计时开始"（requiredExperimentCount=1，对应旧页
 *   hasTimingStartedOnce 门禁）；D2 分析页只必答选择（实验为可选
 *   观察，但提交时附带"最后运行时长"答案）；E1 方案页必答=表格
 *   至少一行 + 💡最佳标记 + 理由非空（旧页三条 missing 检查）。
 * - 模型参数、计算与结果只使用蒸馒头任务内容（models/：发酵时长
 *   1-8 小时参数域、五恒温箱量筒体积表——simulationTableData 原值）。
 * - 真实科学正文（注意事项/情景/对话/资料弹层/假设对比/方法卡/实验
 *   步骤/操作说明/题干/方案说明）逐字入声明，页面同源消费（CP-05
 *   R3-1 / CP-06 C6R1 纪律：页面不得维护第二份副本）。
 */
const G7_BUN_TASK_DECLARATION_SOURCE = {
  repo: 'cp',
  path: 'src/submodules/g7-experiment/declaration.ts',
} as const;

export const G7_BUN_TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g7-experiment',
  moduleName: '7年级蒸馒头科学探究',
  // HCI-CP-11：1.1.0 → 1.2.0——canonical 序列化对齐 backend Jackson 2.12
  // （非 BMP 字符 U+1F4A1 转义为代理对转义；任务内容零变化，发布身份随
  // canonical 口径修正重算，backend 校验器可验证）。
  // HCI-CP-13：1.2.0 → 1.3.0——pageType 全量改为非保留页型名（见文件头
  // 迁移纪律 HCI-CP-13 条目；页面结构/题干/素材零变化，发布身份随页型
  // 改名重算）。
  // HCI-CP-14：1.3.0 → 1.3.1——page_12_solution_selection 补
  // inst_plan_table（fieldId=plan_table）声明（BE-11 发现 3：运行时
  // ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW 发射 field_id=
  // plan_table，registry 漏收致 backend Stage1 HCI_UNKNOWN_REGISTRY_IDENTIFIER
  // fail-closed；对齐 banana/honey 同位页）。页面结构/题干/素材零变化。
  declarationVersion: '1.3.1',
  taskFamily: 'science_inquiry_13page',
  pages: [
    // 逻辑页 1：注意事项（legacy 计时器/复选框页，无 L2 trace 配置）
    {
      pageId: 'intro_notice',
      pageType: 'BUN_NOTICE',
      order: 1,
      title: '注意事项',
      instances: [
        {
          instanceId: 'inst_notice_item_1',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_1',
          content: {
            body: '本次测试一共两个任务，作答时间共{taskDurationMinutes}分钟，当前是第二个任务，大约需要30分钟完成，请注意时间分配。',
          },
        },
        {
          instanceId: 'inst_notice_item_2',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_2',
          content: {
            body: '请按顺序回答每页问题，上一页题目未完成作答，将无法点击进入下一页。',
          },
        },
        {
          instanceId: 'inst_notice_item_3',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_3',
          content: {
            body: '答题时，不要提前点击“下一页”查看后面的内容，否则将无法返回上一页。',
          },
        },
        {
          instanceId: 'inst_notice_item_4',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_4',
          content: {
            body: '遇到系统故障、死机、死循环等特殊情况时，请举手示意老师。',
          },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_notice_countdown',
          description: '注意事项 10 秒倒计时结束后才可勾选确认；倒计时未结束时勾选被阻断',
        },
        {
          kind: 'constraint',
          id: 'fact_notice_confirm_required',
          description: '须勾选"我已阅读并理解上述注意事项"后方可进入任务；倒计时结束后 30 秒未确认将超时自动提交（超时占位答案）',
        },
      ],
    },
    // 逻辑页 2：任务情景介绍（standardPageId: page_01_intro）
    {
      pageId: 'page_01_intro',
      pageType: 'BUN_FLOW',
      order: 2,
      title: '第一题',
      instances: [
        {
          instanceId: 'inst_intro_content',
          componentId: 'hci.content.block',
          fieldId: 'intro_content_bun',
          content: {
            title: '蒸馒头',
            body: '馒头是我国传统的主食之一，其松软的质地和淡淡的香味让人难以抗拒。周末时，热爱烹饪的小明第一次尝试在家蒸馒头，却遇到了一些小问题，请你和他一起探索解决吧！',
            materials: ['assets/images/P1.jpg'],
          },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_intro_scenario',
          description: '情景介绍为信息展示页：仅阅读与进入/离开事实，无必答字段',
          sourceInstanceId: 'inst_intro_content',
        },
      ],
    },
    // 逻辑页 3：对话与提出科学问题（standardPageId: page_02_question_generation）
    {
      pageId: 'page_02_question_generation',
      pageType: 'BUN_TEXT_SINGLE',
      order: 3,
      title: '第二题',
      instances: [
        {
          instanceId: 'inst_chat_dialogue',
          componentId: 'hci.content.block',
          fieldId: 'chat_dialogue_bun',
          content: {
            title: '幸福一家人',
            body: '爸爸妈妈，我发现我蒸的馒头和你们做的不一样，不香又有点软，不够有嚼劲。|我尝尝。味道确实不太对，咬下去有点粘牙。|怎么会这样呢？|第一次做已经很棒了！可能是面团过度发酵了。你掰开馒头，里面是不是有很多大孔？|是呀，妈妈。什么是过度发酵呢？|过度发酵就是面团膨胀的很大，没有弹性了，外观也不好看。|原来是这样！我做的时候面团确实膨胀得很大。|所以蒸馒头前，控制好面的发酵程度很关键，不过发酵过度也很常见。|那面团为什么会发酵过度呢？|这可不好说，我都是凭经验，你可以去查查。',
          },
        },
        {
          instanceId: 'inst_input_question_1',
          componentId: 'hci.text.input',
          fieldId: 'input_question_1',
          questionText: '根据左侧对话，请写出接下来小明要探究的科学问题？',
          placeholder: '请在此处输入你的回答...',
          required: true,
          presentation: { multiline: true, rows: 4, maxLength: 200 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_question_required',
          description: '科学问题必答非空（trim 后非空）方可进入下一页',
          sourceInstanceId: 'inst_input_question_1',
        },
        {
          kind: 'material',
          id: 'fact_dialogue_material',
          description: '左侧对话动画共 10 条消息（小明/爸爸/妈妈交替），对话正文同源自声明',
          sourceInstanceId: 'inst_chat_dialogue',
        },
      ],
    },
    // 逻辑页 4：资料阅读与因素选择（standardPageId: page_03_factor_selection）
    {
      pageId: 'page_03_factor_selection',
      pageType: 'BUN_INFO_SELECTION',
      order: 4,
      title: '第三题',
      instances: [
        {
          instanceId: 'inst_reading_instruction',
          componentId: 'hci.content.block',
          fieldId: 'reading_instruction_bun',
          content: {
            body: '为探索影响面团过度发酵的因素，小明搜集了左侧的五条资料。请点击并查看资料，思考面团过度发酵(膨胀松弛)可能与以下哪些因素有关？单击选择你认为正确的选项，再次点击可取消选择 (可多选)。',
          },
        },
        {
          instanceId: 'inst_resource_card_process',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_process',
          content: {
            title: '蒸馒头全流程',
            body: '蒸馒头全流程资料（全流程图）。',
            materials: ['assets/images/P4.png'],
          },
        },
        {
          instanceId: 'inst_resource_card_principle',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_principle',
          content: {
            title: '发酵原理趣话',
            body: '面团发酵原理|面团发酵主要是酵母菌将面粉中的糖类物质转化为二氧化碳气体和酒精的过程。产生的二氧化碳气体在面团中被面筋网络包裹，使面团膨胀，形成松软的结构。酒精则在后续的蒸制过程中挥发掉，不会对馒头口感产生显著影响。',
            materials: ['assets/images/P4-2.png'],
          },
        },
        {
          instanceId: 'inst_resource_card_techniques',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_techniques',
          content: {
            title: '发酵技巧讲堂',
            body: '发酵技巧讲堂资料（技巧图解）。',
            materials: ['assets/images/P4-3.png'],
          },
        },
        {
          instanceId: 'inst_resource_card_discussion',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_discussion',
          content: {
            title: '发酵问题讨论',
            body: '发酵问题讨论资料（讨论区截图）。',
            materials: ['assets/images/P4-4.jpg'],
          },
        },
        {
          instanceId: 'inst_resource_card_yeast_dosage',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_yeast_dosage',
          content: {
            title: '酵母用量秘籍',
            body: '酵母粉建议用量说明：发酵过程受酵母菌多少影响。在一定范围内，酵母菌越多，发酵速度越快，产生的二氧化碳越多。但当酵母菌过多时，产生的二氧化碳会使面团体积过度膨胀，甚至破坏面团的形状和结构。日常普通酵母粉(主要成分为酵母菌)的建议用量如下:|酵母粉用量 = 面粉量×1%|酵母粉用量示例',
            materials: ['assets/images/P4-5.jpg'],
          },
        },
        {
          instanceId: 'inst_factor_selection',
          componentId: 'hci.choice.multi',
          fieldId: 'factor_selection',
          questionText: '面团过度发酵可能与哪些因素有关？',
          required: true,
          options: [
            { optionId: 'option_time', label: '发酵时长' },
            { optionId: 'option_yeast', label: '酵母用量' },
            { optionId: 'option_temp', label: '发酵温度' },
            { optionId: 'option_sugar', label: '白糖用量' },
            { optionId: 'option_kneading', label: '揉面力度' },
            { optionId: 'option_oil', label: '食用油用量' },
          ],
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_resource_modals',
          description: '五条资料弹层（全流程/发酵原理/发酵技巧/问题讨论/酵母用量），打开/关闭记 OPEN_MODAL/CLOSE_MODAL（含停留时长）',
          sourceInstanceId: 'inst_resource_card_process',
        },
        {
          kind: 'constraint',
          id: 'factor_selection_required',
          description: '因素选择必答至少一项方可进入下一页',
          sourceInstanceId: 'inst_factor_selection',
        },
      ],
    },
    // 逻辑页 5：假设聚焦（standardPageId: page_04_transition）
    {
      pageId: 'page_04_transition',
      pageType: 'BUN_FLOW',
      order: 5,
      title: '第四题',
      instances: [
        {
          instanceId: 'inst_hypothesis_narrative',
          componentId: 'hci.content.block',
          fieldId: 'hypothesis_narrative_bun',
          content: {
            body: '过度发酵和许多因素有关。通过对比自己和妈妈做馒头的流程，小明发现他们在面粉配比、酵母用量和环境湿度等因素上保持一致，唯独在面团的发酵温度和时间上存在差异（如下所示）。据此，小明推测发酵温度和时间控制不当可能是导致自己蒸馒头失败的原因。',
          },
        },
        {
          instanceId: 'inst_card_mama',
          componentId: 'hci.content.block',
          fieldId: 'hypothesis_card_mama',
          content: {
            title: '妈妈',
            body: '发酵温度：35°C|发酵时间：4小时',
            materials: ['assets/images/04-1.png'],
          },
        },
        {
          instanceId: 'inst_card_xiaoming',
          componentId: 'hci.content.block',
          fieldId: 'hypothesis_card_xiaoming',
          content: {
            title: '小明',
            body: '发酵温度：30°C|发酵时间：6小时',
            materials: ['assets/images/04-2.png'],
          },
        },
        {
          instanceId: 'inst_hypothesis_closing',
          componentId: 'hci.content.block',
          fieldId: 'hypothesis_closing_bun',
          content: {
            body: '接下来，请你通过实验，探究小明的猜想是否正确吧!',
          },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_hypothesis_comparison',
          description: '假设聚焦为信息展示页：妈妈（35°C/4小时）与小明（30°C/6小时）流程对比，无必答字段',
          sourceInstanceId: 'inst_card_mama',
        },
      ],
    },
    // 逻辑页 6：方案设计（standardPageId: page_05_plan_generation）
    {
      pageId: 'page_05_plan_generation',
      pageType: 'BUN_TEXT_MULTI_PARALLEL',
      order: 6,
      title: '第五题',
      instances: [
        {
          instanceId: 'inst_design_instruction',
          componentId: 'hci.content.block',
          fieldId: 'design_instruction_bun',
          content: {
            body: '为验证小明的猜想，首先要确定评估面团发酵程度的方法。通过查阅资料，小明发现可以通过测量发酵后的面团体积来进行评估。|请你帮小明想一想，有哪些可以测量面团发酵后体积的方法。请提出三个可能的想法，将其简要陈述在下方方框内。',
            materials: ['assets/images/05-1.png', 'assets/images/05-2.png'],
          },
        },
        {
          instanceId: 'inst_input_idea_1',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_1',
          questionText: '测量面团发酵后体积的方法构思1',
          placeholder: '请在此处输入你的第一个想法',
          required: true,
          presentation: { multiline: true, maxLength: 300 },
        },
        {
          instanceId: 'inst_input_idea_2',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_2',
          questionText: '测量面团发酵后体积的方法构思2',
          placeholder: '请在此处输入你的第二个想法',
          required: true,
          presentation: { multiline: true, maxLength: 300 },
        },
        {
          instanceId: 'inst_input_idea_3',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_3',
          questionText: '测量面团发酵后体积的方法构思3',
          placeholder: '请在此处输入你的第三个想法',
          required: true,
          presentation: { multiline: true, maxLength: 300 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_ideas_min_chars',
          description: '三个测量想法均必答且每个至少 2 字（MIN_CHAR_COUNT=2），300 字上限',
          sourceInstanceId: 'inst_input_idea_1',
        },
      ],
    },
    // 逻辑页 7：方案评估（standardPageId: page_06_method_evaluation）
    {
      pageId: 'page_06_method_evaluation',
      pageType: 'BUN_TEXT_MATRIX_EVALUATION',
      order: 7,
      title: '第六题',
      instances: [
        {
          instanceId: 'inst_evaluation_instruction',
          componentId: 'hci.content.block',
          fieldId: 'evaluation_instruction_bun',
          content: {
            body: '小明提出了以下三种测量面团体积的方法，请对三种方法的优缺点分别进行评价，并写在相应方框内。',
          },
        },
        {
          instanceId: 'inst_method_card_1',
          componentId: 'hci.content.block',
          fieldId: 'method_card_marking',
          content: {
            title: '方法一：标记法',
            body: '将面团近似看成长方体，测量发酵前、后面团的长度、宽度和高度。运用长方体体积公式，算出面团体积。',
          },
        },
        {
          instanceId: 'inst_method_card_2',
          componentId: 'hci.content.block',
          fieldId: 'method_card_water_displacement',
          content: {
            title: '方法二：排水法',
            body: '将一杯盛满水的水杯事先放在水盆中，将面团放入水杯，通过测量水盆中收集的溢出水体积，算出面团体积。',
          },
        },
        {
          instanceId: 'inst_method_card_3',
          componentId: 'hci.content.block',
          fieldId: 'method_card_beaker',
          content: {
            title: '方法三：烧杯法',
            body: '将面团放入带有刻度的烧杯中发酵，直接读取发酵前、后面团的体积。',
          },
        },
        {
          instanceId: 'inst_method_1_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_1_advantage',
          questionText: '方法一（标记法）的优点',
          placeholder: '请填写此方法的优点...',
          required: true,
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_1_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_1_disadvantage',
          questionText: '方法一（标记法）的缺点',
          placeholder: '请填写此方法的缺点...',
          required: true,
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_2_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_2_advantage',
          questionText: '方法二（排水法）的优点',
          placeholder: '请填写此方法的优点...',
          required: true,
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_2_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_2_disadvantage',
          questionText: '方法二（排水法）的缺点',
          placeholder: '请填写此方法的缺点...',
          required: true,
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_3_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_3_advantage',
          questionText: '方法三（烧杯法）的优点',
          placeholder: '请填写此方法的优点...',
          required: true,
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_3_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_3_disadvantage',
          questionText: '方法三（烧杯法）的缺点',
          placeholder: '请填写此方法的缺点...',
          required: true,
          presentation: { multiline: true },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_evaluation_six_fields',
          description: '三种方法的优缺点共 6 个字段均必答非空（filledFieldsCount === 6）',
          sourceInstanceId: 'inst_method_1_advantage',
        },
      ],
    },
    // 逻辑页 8：过渡到模拟实验（standardPageId: page_07_experiment_intro）
    {
      pageId: 'page_07_experiment_intro',
      pageType: 'BUN_FLOW',
      order: 8,
      title: '第七题',
      instances: [
        {
          instanceId: 'inst_intro_bubble',
          componentId: 'hci.content.block',
          fieldId: 'experiment_intro_bubble_bun',
          content: {
            body: '我想借助量筒测量面团发酵前、后的体积。',
          },
        },
        {
          instanceId: 'inst_intro_narrative',
          componentId: 'hci.content.block',
          fieldId: 'experiment_intro_narrative_bun',
          content: {
            body: '小明最终选择借助量筒测量面团发酵前、后的体积。接下来，请你和小明一起通过模拟实验，探究温度和时间对面团发酵程度的影响吧!',
          },
        },
      ],
      facts: [
        {
          kind: 'material',
          id: 'fact_experiment_intro',
          description: '实验过渡为信息展示页（小明对话气泡+引导正文），无必答字段',
          sourceInstanceId: 'inst_intro_narrative',
        },
      ],
    },
    // 逻辑页 9：模拟实验界面介绍与自由探索（standardPageId: page_08_simulation_explore）
    {
      pageId: 'page_08_simulation_explore',
      pageType: 'BUN_SIMULATION_ONLY',
      order: 9,
      title: '第八题',
      instances: [
        {
          instanceId: 'inst_simulation_steps',
          componentId: 'hci.content.block',
          fieldId: 'simulation_steps_bun',
          content: {
            title: '模拟实验步骤如下：',
            body: '将揉好的面团分成5份等质量的小面团（初始体积均为70mL），分别放在5个250ml的量筒中；|准备5个恒温箱，分别设其温度为 20°C、 25°C、 30°C、 35°C、 40°C；|将量筒放入恒温箱，每隔1小时(1-8小时)记录恒温箱中量筒的读数。',
          },
        },
        {
          instanceId: 'inst_simulation_guide',
          componentId: 'hci.content.block',
          fieldId: 'simulation_operation_guide_bun',
          content: {
            title: '【说明】右侧为实验互动界面:',
            body: '单击+或者-可调整发酵时间。|设好时间后，单击计时开始，面团会在量筒中发酵，体积不断膨胀。|发酵结束后，量筒下方体积框内----显示面团体积。|单击重置可重新开始。',
          },
        },
        {
          instanceId: 'bun_fermentation',
          componentId: 'hci.experiment.simulation',
          fieldId: 'bun_fermentation_experiment',
          questionText:
            '蒸馒头模拟实验：单击 -/+ 按钮可调整发酵时间，设好时间后单击计时开始，五个恒温箱量筒中的面团发酵膨胀，量筒下方体积框显示面团体积；单击重置可重新开始。',
          // 蒸馒头原面板运行按钮文案"计时开始"（共享默认"开始实验"）——
          // 呈现层任务内容进声明，变更须升 declarationVersion
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.bun-fermentation', modelVersion: '1.0.0' },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_sim_explore_must_run',
          description: '自由实验页必做 1 次"计时开始"（EXECUTE_EXP ≥ 1）方可进入下一页；提交时附带最后运行的发酵时长答案',
          sourceInstanceId: 'bun_fermentation',
        },
      ],
    },
    // 逻辑页 10：模拟实验问题一（standardPageId: page_09_experiment_question_1）
    {
      pageId: 'page_09_experiment_question_1',
      pageType: 'BUN_SIMULATION_QUESTION',
      order: 10,
      title: '第九题',
      instances: [
        {
          instanceId: 'question_1',
          componentId: 'hci.choice.single',
          fieldId: 'question_1',
          questionText: '问题1: 通过模拟实验表明，发酵3小时后， 在下列哪个温度条件下，面团发酵后的体积最大？',
          required: true,
          options: [
            { optionId: 'option_20', label: '20°C' },
            { optionId: 'option_25', label: '25°C' },
            { optionId: 'option_30', label: '30°C' },
            { optionId: 'option_35', label: '35°C' },
            { optionId: 'option_40', label: '40°C' },
          ],
        },
        {
          instanceId: 'bun_fermentation_q1',
          componentId: 'hci.experiment.simulation',
          fieldId: 'bun_fermentation_experiment_q1',
          questionText:
            '蒸馒头模拟实验（问题1 页）：单击 -/+ 按钮可调整发酵时间，设好时间后单击计时开始；实验为可选观察，提交时附带最后运行的发酵时长。',
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.bun-fermentation', modelVersion: '1.0.0' },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_q1_required',
          description: '问题1 必答单选（实验可选）；提交时若有运行则附带"模拟发酵时长选择_Q1"',
          sourceInstanceId: 'question_1',
        },
      ],
    },
    // 逻辑页 11：模拟实验问题二（standardPageId: page_10_experiment_question_2）
    {
      pageId: 'page_10_experiment_question_2',
      pageType: 'BUN_SIMULATION_QUESTION',
      order: 11,
      title: '第十题',
      instances: [
        {
          instanceId: 'question_2',
          componentId: 'hci.choice.single',
          fieldId: 'question_2',
          questionText: '问题2: 通过模拟实验表明，在 35°C 时，面团需要多长时间，能够发酵到95ml？',
          required: true,
          options: [
            { optionId: 'option_1', label: '1小时' },
            { optionId: 'option_2', label: '2小时' },
            { optionId: 'option_3', label: '3小时' },
            { optionId: 'option_4', label: '4小时' },
            { optionId: 'option_5', label: '5小时' },
            { optionId: 'option_6', label: '6小时' },
            { optionId: 'option_7', label: '7小时' },
            { optionId: 'option_8', label: '8小时' },
          ],
        },
        {
          instanceId: 'bun_fermentation_q2',
          componentId: 'hci.experiment.simulation',
          fieldId: 'bun_fermentation_experiment_q2',
          questionText:
            '蒸馒头模拟实验（问题2 页）：单击 -/+ 按钮可调整发酵时间，设好时间后单击计时开始；实验为可选观察，提交时附带最后运行的发酵时长。',
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.bun-fermentation', modelVersion: '1.0.0' },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_q2_required',
          description: '问题2 必答单选（实验可选）；提交时若有运行则附带"模拟发酵时长选择_Q2"',
          sourceInstanceId: 'question_2',
        },
      ],
    },
    // 逻辑页 12：模拟实验问题三（standardPageId: page_11_experiment_question_3）
    {
      pageId: 'page_11_experiment_question_3',
      pageType: 'BUN_SIMULATION_QUESTION',
      order: 12,
      title: '第十一题',
      instances: [
        {
          instanceId: 'question_3',
          componentId: 'hci.choice.single',
          fieldId: 'question_3',
          questionText: '问题3: 通过模拟实验表明，在下列哪个温度下，发酵一直在进行，但比较缓慢？',
          required: true,
          options: [
            { optionId: 'option_20', label: '20°C' },
            { optionId: 'option_25', label: '25°C' },
            { optionId: 'option_30', label: '30°C' },
            { optionId: 'option_35', label: '35°C' },
            { optionId: 'option_40', label: '40°C' },
          ],
        },
        {
          instanceId: 'bun_fermentation_q3',
          componentId: 'hci.experiment.simulation',
          fieldId: 'bun_fermentation_experiment_q3',
          questionText:
            '蒸馒头模拟实验（问题3 页）：单击 -/+ 按钮可调整发酵时间，设好时间后单击计时开始；实验为可选观察，提交时附带最后运行的发酵时长。',
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.bun-fermentation', modelVersion: '1.0.0' },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_q3_required',
          description: '问题3 必答单选（实验可选）；提交时若有运行则附带"模拟发酵时长选择_Q3"',
          sourceInstanceId: 'question_3',
        },
      ],
    },
    // 逻辑页 13：方案选择（standardPageId: page_12_solution_selection）
    // **末页兼任务出口**：提交成功即任务完成（Flow 999）——本页有三个
    // 必答答案（方案组合/最佳方案/理由），不是纯完成页。
    {
      pageId: 'page_12_solution_selection',
      pageType: 'BUN_CHART_PLAN_DECISION',
      order: 13,
      title: '第十二题',
      instances: [
        {
          instanceId: 'inst_solution_instruction',
          componentId: 'hci.content.block',
          fieldId: 'solution_instruction_bun',
          content: {
            body: '经实验,小明绘制出了温度、时间与发酵后面团体积的关系图(见左侧图表)。妈妈告诉小明:当面团膨胀到初始体积的1.5倍时，可停止发酵开始蒸制，蒸出的馒头口感最佳。已知面团初始体积为70ml，请根据折线图，找到面团膨胀到最佳状态时所有可能的温度和时间组合，选入右侧表格中。选择完成后，在你认为最合适的方案前点亮 💡，并在下方方框内，简要说明选择该组合的理由。',
          },
        },
        {
          instanceId: 'inst_solution_chart',
          componentId: 'hci.content.block',
          fieldId: 'solution_chart_bun',
          content: {
            title: '温度、时间与面团体积关系图',
            body: '温度、时间与面团体积关系图（五个温度系列 × 1-8 小时，体积 65-130ml；数据源同模拟实验表）。',
          },
        },
        {
          instanceId: 'inst_plan_table_instruction',
          componentId: 'hci.content.block',
          fieldId: 'plan_table_instruction_bun',
          content: {
            title: '方案选择表',
            body: '温度可选 20-40°C（5 档），时间可选 1-8 小时（0.5 小时步进）；每行选择一个温度与时间组合，💡 标记最佳方案（可切换），可新增/删除行。',
          },
        },
        {
          // HCI-CP-14（BE-11 发现 3）：补动态方案表格交互字段声明。运行时
          // Page13SolutionSelection 经共享 dynamicTable logger 发射
          // ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW（field_id=
          // plan_table），1.3.0 及此前 registry 漏收该字段，backend
          // validateRegistryIdentifiers fail-closed
          // （HCI_UNKNOWN_REGISTRY_IDENTIFIER）。对齐 banana/honey 同位页
          // plan_table（inst_plan_table）声明形态。
          instanceId: 'inst_plan_table',
          componentId: 'hci.content.block',
          fieldId: 'plan_table',
          content: {
            title: '方案选择',
            body: '动态方案表格：新增方案行、每行选择温度（20-40°C 5 档）与时间（1-8 小时 0.5 步进）、💡 标记最优方案（可切换）、可删除行（ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW 采集，field_id=plan_table）。',
          },
        },
        {
          instanceId: 'inst_reason_text',
          componentId: 'hci.text.input',
          fieldId: 'solution_reason',
          questionText: '请说明理由:',
          placeholder: '请在此处输入选择最佳方案的理由...',
          required: true,
          presentation: { multiline: true, rows: 3 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_solution_required',
          description: '方案页必答=至少一行方案 + 💡最佳标记 + 理由非空（三条 missing 检查：solutions/best_solution/reason）；提交成功即任务完成（Flow 999 出口）',
          sourceInstanceId: 'inst_reason_text',
        },
        {
          kind: 'material',
          id: 'fact_solution_chart',
          description: '左侧折线图（五温度系列 × 1-8 小时体积关系），悬停记 CHART_HOVER',
          sourceInstanceId: 'inst_solution_chart',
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
  source: G7_BUN_TASK_DECLARATION_SOURCE,
};

export default G7_BUN_TASK_DECLARATION;

/** 声明页 → legacy 页身份映射（页面渲染按它取蒸馒头专有部件） */
const LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID: Record<string, string> = {
  intro_notice: 'Page_01_Precautions',
  page_01_intro: 'Page_02_Introduction',
  page_02_question_generation: 'Page_03_Dialogue_Question',
  page_03_factor_selection: 'Page_04_Material_Reading_Factor_Selection',
  page_04_transition: 'Page_10_Hypothesis_Focus',
  page_05_plan_generation: 'Page_11_Solution_Design_Measurement_Ideas',
  page_06_method_evaluation: 'Page_12_Solution_Evaluation_Measurement_Critique',
  page_07_experiment_intro: 'Page_13_Transition_To_Simulation',
  page_08_simulation_explore: 'Page_14_Simulation_Intro_Exploration',
  page_09_experiment_question_1: 'Page_15_Simulation_Question_1',
  page_10_experiment_question_2: 'Page_16_Simulation_Question_2',
  page_11_experiment_question_3: 'Page_17_Simulation_Question_3',
  page_12_solution_selection: 'Page_18_Solution_Selection',
};

export function getLegacyPageIdByStandardPageId(standardPageId: string): string | undefined {
  return LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID[standardPageId];
}

export interface BunDeclarationPageConfig {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
}

/**
 * 页码绑定从蒸馒头 mapping PAGE_CONFIGS 派生（单一来源）：
 * 声明页（standardPageId）→ legacy 页 → subPageNum/stepIndex。
 * 注意：注意事项页（intro_notice）不在 TRACE_PAGE_CONFIGS（无 L2），
 * 但其页码绑定（1.01）仍随包导出（提交页码契约的一部分）。
 */
export const G7_BUN_DECLARATION_PAGE_CONFIGS: BunDeclarationPageConfig[] =
  G7_BUN_TASK_DECLARATION.pages.map(page => {
    const legacyPageId = LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID[page.pageId];
    const mappingConfig = PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
    if (!mappingConfig) {
      throw new Error(
        `[g7-experiment] 声明页 ${page.pageId} 缺少 mapping 页码绑定（legacy: ${legacyPageId}）`
      );
    }
    return {
      pageId: page.pageId,
      subPageNum: mappingConfig.subPageNum,
      stepIndex: mappingConfig.stepIndex,
    };
  });

export function getDeclarationPageByStandardPageId(
  standardPageId: string
): TaskDeclaration['pages'][number] | undefined {
  return G7_BUN_TASK_DECLARATION.pages.find(page => page.pageId === standardPageId);
}
