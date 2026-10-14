import type { TaskDeclaration } from '@shared/assembly/types.ts';
import { PAGE_CONFIGS } from './mapping.ts';

/**
 * 蜂蜜黏度任务声明（HCI-CP-06，第二个真实模块迁移，形态承接 CP-05 banana）。
 *
 * 本文件是 g7-honey-viscosity-experiment 的同源组装配置唯一维护源：
 * 页面结构、字段/选项/素材身份、实验模型引用与页面事实均从本声明
 * 导出（field/content registry、合同包、页面事实由导出命令生成并受
 * sync 测试保护）；页面实现消费本声明渲染（共享交互组件 + 蜂蜜
 * 专有部件），不再各自维护题干/选项常量。
 *
 * 迁移纪律（票据 AC01/AC02/AC04）：
 * - 14 个映射页 = 1 注意事项页 + 13 科学探究流程页（含独立完成页）；
 *   流程页 pageId/pageType 与 TRACE_PAGE_CONFIGS 的 standardPageId/
 *   page_type 同源（KB canonical 13 页族）。
 * - HCI-CP-13（1.5.0 升版）：pageType 自 KB canonical 拓扑名（A1_NOTICE/
 *   A1_FLOW/B1…/E1 族）改为非保留页型名 HONEY_<拓扑语义>（1:1 映射，
 *   零语义损失）。原因：BE-02 冻结保留集 HciStage1Algorithm.java:36-41
 *   拒绝 science-inquiry v2.2 固定拓扑名（复用 → 真实页全部
 *   ALGORITHM_PAGE_MISMATCH，BE-08 发现 1）；用户 2026-10-13 终裁选项 A
 *   （CP 升版包改名，BE-02 保留名契约不动）。命名遵循代表模块包
 *   HCI_、G4_ 前缀形态；KB canonical 族拓扑词汇保留在语义段。
 * - 题干、素材、页序、必答与实验次数规则原样保留：D1 自由实验页必做
 *   1 次实验（requiredExperimentCount=1，KB v2.3 §15——与 banana 的
 *   可跳过不同，是蜂蜜任务自有规则）；D2 分析页只必答选择（实验为
 *   可选观察）；E1 理由至少 4 字。
 * - 模型参数、计算与结果只使用蜂蜜任务内容（models/ 目录：温度
 *   25-45℃ 档位、四量筒落球时间表），不串用香蕉定义。
 * - 蜂蜜专有部件（对话动画、资料图片弹层、天气日历、折线图、动态
 *   方案表格）在声明中登记内容身份，页面用专有实现渲染，保持既有
 *   OPEN_MODAL/CLOSE_MODAL/ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/
 *   CHART_HOVER 采集语义。
 */
const HONEY_TASK_DECLARATION_SOURCE = {
  repo: 'cp',
  path: 'src/submodules/g7-honey-viscosity-experiment/declaration.ts',
} as const;

export const G7_HONEY_TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g7-honey-viscosity-experiment',
  moduleName: '7年级蜂蜜黏度科学探究',
  // HCI-CP-13：1.4.0 → 1.5.0——pageType 全量改为非保留页型名（见文件头
  // 迁移纪律 HCI-CP-13 条目；页面结构/题干/素材零变化，发布身份随页型
  // 改名重算）。
  // HCI-CP-14：1.5.0 → 1.5.1——page_08_simulation_explore 补
  // fact_reset_rerun_scenario 重置/再运行场景事件定义（CP-13 终审
  // F-S1：真实重跑 1.09 仅单次执行链，重置+再运行未覆盖且未在包内容
  // 中定义）。页面结构/题干/素材零变化；单次执行提交门槛
  // （required_experiment_count=1）不变。
  declarationVersion: '1.5.1',
  taskFamily: 'science_inquiry_13page',
  pages: [
    // 逻辑页 1：注意事项（legacy 计时器/复选框页，无 L2 trace 配置）
    {
      pageId: 'intro_notice',
      pageType: 'HONEY_NOTICE',
      order: 1,
      title: '注意事项',
      instances: [
        {
          instanceId: 'inst_notice_item_1',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_1',
          content: {
            title: '7年级蜂蜜黏度科学探究',
            body: '本次任务主题为 蜂蜜黏度，预计用时 {taskDurationMinutes} 分钟，请合理安排时间。',
          },
        },
        {
          instanceId: 'inst_notice_item_2',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_2',
          content: {
            body: '请按顺序完成所有页面，先认真阅读说明，再进入后续探究内容。',
          },
        },
        {
          instanceId: 'inst_notice_item_3',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_3',
          content: {
            body: '不要在准备不足时提前进入下一页，以免影响后续作答与操作记录。',
          },
        },
        {
          instanceId: 'inst_notice_item_4',
          componentId: 'hci.content.block',
          fieldId: 'notice_item_4',
          content: {
            body: '如遇到设备或页面异常，请保持当前页面并及时示意老师。',
          },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_notice_countdown',
          description: '注意事项 30 秒倒计时结束后才可勾选确认；倒计时未结束时勾选与进入下一页均被阻断（countdown_not_finished）',
        },
        {
          kind: 'constraint',
          id: 'fact_notice_confirm_required',
          description: '须勾选"我已阅读并理解上述注意事项"（instructions_read）且倒计时完成（timer_completed）方可进入任务',
        },
      ],
    },
    // 逻辑页 2：任务情景介绍（standardPageId: page_01_intro）
    {
      pageId: 'page_01_intro',
      pageType: 'HONEY_FLOW',
      order: 2,
      title: '蜂蜜的奥秘',
      instances: [
        {
          instanceId: 'inst_intro_content',
          componentId: 'hci.content.block',
          fieldId: 'intro_content_honey',
          content: {
            title: '蜂蜜的奥秘',
            body: '情景介绍页（未换装呈现，正文唯一源在 Page02HoneyIntro 页面实现）：蜂蜜存放一段时间后变稀的情景引入，配蜂蜜背景动画与探索邀请。',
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
      pageType: 'HONEY_TEXT_SINGLE',
      order: 3,
      title: '蜂蜜的奥秘',
      instances: [
        {
          instanceId: 'inst_chat_dialogue',
          componentId: 'hci.content.block',
          fieldId: 'chat_dialogue',
          content: {
            title: '小明和爸爸的对话',
            body: '爸爸，今天倒蜂蜜时，我发现蜂蜜没有之前那么黏稠了。|我看看，好像是变稀了。|怎么会这样呢？|是不是蜂蜜过保质期了？|不是啊，爸爸，还有一年才过期呢。|那是不是最近天气太热，或者存放的地方不对？|我看了说明，蜂蜜是要避光保存的。我平时就放在橱柜里，应该不会被太阳晒到。是不是有别的原因呢？|这我就不清楚了，你可以上网查查，回头也给我讲讲。|好的！',
          },
        },
        {
          instanceId: 'inst_input_question_1',
          componentId: 'hci.text.input',
          fieldId: 'input_question_1',
          questionText: '根据左侧对话，请写出接下来小明要探究的科学问题？',
          required: true,
          placeholder: '请在此处输入你的回答...',
          // 蜂蜜原规则：多行 4 行、无字数上限（banana Q1 为 200 字上限，不串用）
          presentation: { multiline: true, rows: 4 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：input_question_1（Q1_科学问题，非空）',
          sourceInstanceId: 'inst_input_question_1',
        },
        {
          kind: 'material',
          id: 'fact_chat_content_ids',
          description: '对话内容身份 dialogue_bubble_02_01..dialogue_bubble_02_09 与 instruction_text_02_01（对话动画由蜂蜜专有 DialogueChat 渲染）',
          sourceInstanceId: 'inst_chat_dialogue',
        },
      ],
    },
    // 逻辑页 4：资料阅读与因素选择（standardPageId: page_03_factor_selection）
    {
      pageId: 'page_03_factor_selection',
      pageType: 'HONEY_INFO_SELECTION',
      order: 4,
      title: '蜂蜜变稀：资料阅读',
      instances: [
        {
          instanceId: 'inst_resource_card_brewing',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_brewing',
          content: { title: '蜂蜜酿造流程', body: '蜂蜜酿造流程图资料（素材 蜂蜜酿造流程.png，弹层查看）。' },
        },
        {
          instanceId: 'inst_resource_card_viscosity',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_viscosity',
          content: { title: '黏度原理揭秘', body: '黏度原理揭秘图解（素材 黏度原理揭秘.png，弹层查看）。' },
        },
        {
          instanceId: 'inst_resource_card_qa',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_qa',
          content: { title: '蜂蜜知识问答', body: '蜂蜜知识问答资料（素材 蜂蜜知识问答.png，弹层查看）。' },
        },
        {
          instanceId: 'inst_resource_card_storage',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_storage',
          content: { title: '蜂蜜储存说明', body: '蜂蜜储存说明资料（素材 蜂蜜存储说明.png，弹层查看）。' },
        },
        {
          instanceId: 'inst_resource_card_adulteration',
          componentId: 'hci.content.block',
          fieldId: 'resource_card_adulteration',
          content: { title: '掺假蜂蜜探析', body: '掺假蜂蜜探析资料（素材 掺假蜂蜜探析.png，弹层查看）。' },
        },
        {
          instanceId: 'inst_reading_instruction',
          componentId: 'hci.content.block',
          fieldId: 'reading_instruction',
          content: {
            body: '为探究影响蜂蜜黏度的因素，小明搜集了左侧的五条资料。请点击并查看资料，思考蜂蜜黏度可能与以下哪些因素有关？单击选择你认为可能的选项，再次点击可取消选择（可多选）。',
          },
        },
        {
          instanceId: 'inst_factor_selection',
          componentId: 'hci.choice.multi',
          fieldId: 'factor_selection',
          questionText: '蜂蜜变稀可能与以下哪些因素有关？（单击选择你认为可能的选项，再次点击可取消选择，可多选）',
          required: true,
          options: [
            { optionId: 'option_a', label: '含水量' },
            { optionId: 'option_b', label: '环境湿度' },
            { optionId: 'option_c', label: '人为搅拌' },
            { optionId: 'option_d', label: '微生物发酵' },
            { optionId: 'option_e', label: '倾倒速度' },
            { optionId: 'option_f', label: '掺入杂质' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：factor_selection（Q2_影响因素，至少一项选择；6 个候选因素全量注册）',
          sourceInstanceId: 'inst_factor_selection',
        },
        {
          kind: 'actionable_object',
          id: 'fact_material_cards',
          description: '五条资料以图片弹层查看（OPEN_MODAL/CLOSE_MODAL 采集 resource_card_brewing/viscosity/qa/storage/adulteration），查看资料是回答因素选择的前置材料',
        },
      ],
    },
    // 逻辑页 5：假设/任务过渡（standardPageId: page_04_transition）
    {
      pageId: 'page_04_transition',
      pageType: 'HONEY_FLOW',
      order: 5,
      title: '蜂蜜变稀：提出假设',
      instances: [
        {
          instanceId: 'inst_hypothesis_content',
          componentId: 'hci.content.block',
          fieldId: 'hypothesis_content',
          content: {
            title: '提出假设',
            body: '假设陈述页（未换装呈现，正文唯一源在 Page05HoneyHypothesis 页面实现）：小明基于橱柜存放与成都高温多雨环境提出假设，配 16 天成都天气日历。',
          },
        },
      ],
      facts: [
        {
          kind: 'system_feedback',
          id: 'fact_hypothesis_statement',
          description: '假设正文（环境温度和水分含量是影响蜂蜜黏度变化的关键因素）与天气日历为系统呈现材料，本页无必答字段',
          sourceInstanceId: 'inst_hypothesis_content',
        },
      ],
    },
    // 逻辑页 6：比较方案设计（standardPageId: page_05_plan_generation）
    {
      pageId: 'page_05_plan_generation',
      pageType: 'HONEY_TEXT_MULTI_PARALLEL',
      order: 6,
      title: '蜂蜜变稀：方案设计',
      instances: [
        {
          instanceId: 'inst_plan_instruction',
          componentId: 'hci.content.block',
          fieldId: 'plan_generation_instruction',
          content: {
            body: '为验证小明的猜想，首先要确定评估蜂蜜黏度的方法。假设有两瓶蜂蜜，请你帮小明想一想，有哪些可以比较两瓶蜂蜜黏度的方法。请提出三个可能的想法，将其简要陈述在下方方框内。',
          },
        },
        {
          instanceId: 'inst_input_idea_1',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_1',
          questionText: '请提出比较两瓶蜂蜜黏度的方法1',
          required: true,
          placeholder: '请输入你的第一个想法',
          presentation: { multiline: true, maxLength: 300 },
        },
        {
          instanceId: 'inst_input_idea_2',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_2',
          questionText: '请提出比较两瓶蜂蜜黏度的方法2',
          required: true,
          placeholder: '请输入你的第二个想法',
          presentation: { multiline: true, maxLength: 300 },
        },
        {
          instanceId: 'inst_input_idea_3',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_3',
          questionText: '请提出比较两瓶蜂蜜黏度的方法3',
          required: true,
          placeholder: '请输入你的第三个想法',
          presentation: { multiline: true, maxLength: 300 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：input_idea_1、input_idea_2、input_idea_3（Q3a/Q3b/Q3c 想法，非空；三字段独立作答，300 字上限）',
          sourceInstanceId: 'inst_input_idea_1',
        },
      ],
    },
    // 逻辑页 7：比较方案评估（standardPageId: page_06_method_evaluation）
    {
      pageId: 'page_06_method_evaluation',
      pageType: 'HONEY_TEXT_MATRIX_EVALUATION',
      order: 7,
      title: '蜂蜜变稀：方案评估',
      instances: [
        {
          instanceId: 'inst_method_evaluation_instruction',
          componentId: 'hci.content.block',
          fieldId: 'method_evaluation_instruction',
          content: {
            body: '小明提出了以下三种比较蜂蜜黏度的方法。请分析三种方法的优缺点，并写在相应的方框内。',
          },
        },
        {
          instanceId: 'inst_method_material_1',
          componentId: 'hci.content.block',
          fieldId: 'method_material_1',
          content: {
            title: '方法一：观察法',
            body: '从两瓶蜂蜜中各取一滴，分别滴在纸上，观察形状。',
          },
        },
        {
          instanceId: 'inst_method_material_2',
          componentId: 'hci.content.block',
          fieldId: 'method_material_2',
          content: {
            title: '方法二：落球法',
            body: '从两瓶蜂蜜中各取 200ml，分别装入量筒。将小钢球垂直落入，测量落到底部的时间。',
          },
        },
        {
          instanceId: 'inst_method_material_3',
          componentId: 'hci.content.block',
          fieldId: 'method_material_3',
          content: {
            title: '方法三：流速法',
            body: '用滴管从两瓶蜂蜜中各取一滴，滴到倾斜角度相同的试管内壁上，观察蜂蜜流到试管底部的时间。',
          },
        },
        {
          instanceId: 'inst_method_1_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_1_advantage',
          questionText: '观察法的优点',
          required: true,
          placeholder: '请填写此方法的优点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_1_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_1_disadvantage',
          questionText: '观察法的缺点',
          required: true,
          placeholder: '请填写此方法的缺点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_2_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_2_advantage',
          questionText: '落球法的优点',
          required: true,
          placeholder: '请填写此方法的优点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_2_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_2_disadvantage',
          questionText: '落球法的缺点',
          required: true,
          placeholder: '请填写此方法的缺点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_3_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_3_advantage',
          questionText: '流速法的优点',
          required: true,
          placeholder: '请填写此方法的优点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_3_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_3_disadvantage',
          questionText: '流速法的缺点',
          required: true,
          placeholder: '请填写此方法的缺点...',
          presentation: { multiline: true },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：method_1_advantage、method_1_disadvantage、method_2_advantage、method_2_disadvantage、method_3_advantage、method_3_disadvantage（Q4a-Q4f，非空；各字段独立状态，无字数上限）',
          sourceInstanceId: 'inst_method_1_advantage',
        },
      ],
    },
    // 逻辑页 8：实验介绍/过渡（standardPageId: page_07_experiment_intro）
    {
      pageId: 'page_07_experiment_intro',
      pageType: 'HONEY_FLOW',
      order: 8,
      title: '蜂蜜变稀：开启探索之旅',
      instances: [
        {
          instanceId: 'inst_experiment_intro_content',
          componentId: 'hci.content.block',
          fieldId: 'experiment_intro_content',
          content: {
            body: '实验介绍页（未换装呈现，正文唯一源在 Page08HoneyExperimentIntro 页面实现）：小明陈述用落球法探究温度、含水量与落球时间关系的方案，配量筒与小钢球动画。',
          },
        },
      ],
      facts: [
        {
          kind: 'system_feedback',
          id: 'fact_intro_animation',
          description: '量筒小钢球动画为系统演示（自动循环播放），与学生操作区分；本页无必答字段',
          sourceInstanceId: 'inst_experiment_intro_content',
        },
      ],
    },
    // 逻辑页 9：自由实验探索（standardPageId: page_08_simulation_explore）
    {
      pageId: 'page_08_simulation_explore',
      pageType: 'HONEY_SIMULATION_ONLY',
      order: 9,
      title: '蜂蜜变稀：模拟实验',
      instances: [
        {
          instanceId: 'inst_experiment_steps',
          componentId: 'hci.content.block',
          fieldId: 'simulation_instruction_08_01',
          content: {
            title: '模拟实验步骤如下：',
            body: '取含水量为15%, 17%, 19%, 21%的蜂蜜各200ml，分别放入4个量筒中；\n将量筒放入恒温箱中，恒温箱温度可设为25℃, 30℃, 35℃, 40℃, 45℃；\n释放量筒上方的小钢球，记录小钢球下落至量筒底部的总用时；',
          },
        },
        {
          instanceId: 'inst_experiment_operation_guide',
          componentId: 'hci.content.block',
          fieldId: 'experiment_operation_guide',
          content: {
            title: '【说明】右侧为实验互动界面:',
            body: '单击{icon_minus}{icon_plus}可调整温度；\n设好温度后，单击{icon_start}，小钢球会下落至量筒底部，量筒下方时间框{icon_time}显示下落总用时；\n单击{icon_reset}可重新开始。',
          },
        },
        {
          instanceId: 'honey_viscosity',
          componentId: 'hci.experiment.simulation',
          fieldId: 'honey_viscosity_experiment',
          questionText: '蜂蜜黏度模拟实验：单击 -/+ 按钮可调整温度，设好温度后单击计时开始，四个量筒中的小钢球下落至底部，量筒下方时间框显示下落总用时；单击重置可重新开始。',
          // 蜂蜜原面板运行按钮文案"计时开始"（共享默认"开始实验"）——
          // 呈现层任务内容进声明，变更须升 declarationVersion
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.honey-viscosity', modelVersion: '1.0.0' },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_experiment_count',
          description: 'D1 必做实验页：提交前须至少完成 1 次实验运行（EXECUTE_EXP 计数 ≥ 1，KB v2.3 §15 required_experiment_count=1；蜂蜜任务自有规则，banana 为 0 可跳过）',
          sourceInstanceId: 'honey_viscosity',
        },
        {
          kind: 'system_feedback',
          id: 'fact_result_display',
          description: '落球结果画面由系统呈现（动画时长=该次运行最长下落时间，期间温度/计时/重置均锁定=蜂蜜原面板语义）；实验事件仅在学生调整温度/计时/重置时记录（SET_EXP_PARAM/EXECUTE_EXP/RESET_EXP）',
          sourceInstanceId: 'honey_viscosity',
        },
        {
          // HCI-CP-14（CP-13 终审 F-S1 补齐）：重置/再运行场景事件定义。
          // 单次执行链（START_PAGE→PAGE_IDLE→EXECUTE_EXP(run_seq=1)→
          // PAGE_IDLE→SUBMIT_ATTEMPT）的扩展形态：落球动画锁窗（时长=该次
          // 运行最长下落时间，25℃ 为 16.5s）结束后方可重置/再运行——
          // RESET_EXP 记 param_snapshot_before_reset 与 reset_count（蜂蜜
          // 语义保留已选温度），再运行为 EXECUTE_EXP(run_seq=2+，run_seq
          // 跨重置单调递增；重置清除防抖窗，同参数再运行仍发射)。场景与
          // 单次执行并存，required_experiment_count=1 提交门槛不变。
          kind: 'actionable_object',
          id: 'fact_reset_rerun_scenario',
          description: '重置/再运行场景（RESET_EXP 链）：单次执行链扩展形态——运行（EXECUTE_EXP，run_seq=1）→待动画锁窗结束→重置（RESET_EXP：param_snapshot_before_reset/reset_count，蜂蜜语义保留已选温度）→再运行（EXECUTE_EXP，run_seq=2+，跨重置单调递增）→提交；锁窗内重置/调温被拦截（fact_result_display 原面板语义）',
          sourceInstanceId: 'honey_viscosity',
        },
      ],
    },
    // 逻辑页 10：实验分析一（standardPageId: page_09_experiment_question_1）
    {
      pageId: 'page_09_experiment_question_1',
      pageType: 'HONEY_SIMULATION_QUESTION',
      order: 10,
      title: '实验分析（1/3）',
      instances: [
        {
          instanceId: 'honey_viscosity',
          componentId: 'hci.experiment.simulation',
          fieldId: 'honey_viscosity_experiment',
          questionText: '蜂蜜黏度模拟实验：单击 -/+ 按钮可调整温度，设好温度后单击计时开始，四个量筒中的小钢球下落至底部，量筒下方时间框显示下落总用时；单击重置可重新开始。',
          // 蜂蜜原面板运行按钮文案"计时开始"（共享默认"开始实验"）——
          // 呈现层任务内容进声明，变更须升 declarationVersion
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.honey-viscosity', modelVersion: '1.0.0' },
        },
        {
          instanceId: 'question_1',
          componentId: 'hci.choice.single',
          fieldId: 'question_1',
          questionText: '问题1：模拟实验表明，在40℃条件下，蜂蜜的含水量为多少时，小钢球的下落时间最长？',
          required: true,
          options: [
            { optionId: 'option_a', label: '15%' },
            { optionId: 'option_b', label: '17%' },
            { optionId: 'option_c', label: '19%' },
            { optionId: 'option_d', label: '21%' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：question_1（Q5_含水量下落时间最长）作答即可推进；本页实验为可选观察（不强制运行——蜂蜜任务自有规则）',
          sourceInstanceId: 'question_1',
        },
      ],
    },
    // 逻辑页 11：实验分析二（standardPageId: page_10_experiment_question_2）
    {
      pageId: 'page_10_experiment_question_2',
      pageType: 'HONEY_SIMULATION_QUESTION',
      order: 11,
      title: '实验分析（2/3）',
      instances: [
        {
          instanceId: 'honey_viscosity',
          componentId: 'hci.experiment.simulation',
          fieldId: 'honey_viscosity_experiment',
          questionText: '蜂蜜黏度模拟实验：单击 -/+ 按钮可调整温度，设好温度后单击计时开始，四个量筒中的小钢球下落至底部，量筒下方时间框显示下落总用时；单击重置可重新开始。',
          // 蜂蜜原面板运行按钮文案"计时开始"（共享默认"开始实验"）——
          // 呈现层任务内容进声明，变更须升 declarationVersion
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.honey-viscosity', modelVersion: '1.0.0' },
        },
        {
          instanceId: 'question_2',
          componentId: 'hci.choice.single',
          fieldId: 'question_2',
          questionText: '问题2：模拟实验表明，当蜂蜜的含水量为15%时，温度至少需要达到多少度，才能使小钢球的下落时间小于5秒？',
          required: true,
          options: [
            { optionId: 'option_a', label: '25℃' },
            { optionId: 'option_b', label: '30℃' },
            { optionId: 'option_c', label: '35℃' },
            { optionId: 'option_d', label: '40℃' },
            { optionId: 'option_e', label: '45℃' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：question_2（Q6_温度阈值）作答即可推进；本页实验为可选观察（不强制运行）',
          sourceInstanceId: 'question_2',
        },
      ],
    },
    // 逻辑页 12：实验分析三（standardPageId: page_11_experiment_question_3）
    {
      pageId: 'page_11_experiment_question_3',
      pageType: 'HONEY_SIMULATION_QUESTION',
      order: 12,
      title: '实验分析（3/3）',
      instances: [
        {
          instanceId: 'honey_viscosity',
          componentId: 'hci.experiment.simulation',
          fieldId: 'honey_viscosity_experiment',
          questionText: '蜂蜜黏度模拟实验：单击 -/+ 按钮可调整温度，设好温度后单击计时开始，四个量筒中的小钢球下落至底部，量筒下方时间框显示下落总用时；单击重置可重新开始。',
          // 蜂蜜原面板运行按钮文案"计时开始"（共享默认"开始实验"）——
          // 呈现层任务内容进声明，变更须升 declarationVersion
          presentation: { runLabel: '计时开始' },
          experimentModel: { modelId: 'model.honey-viscosity', modelVersion: '1.0.0' },
        },
        {
          instanceId: 'question_3',
          componentId: 'hci.choice.single',
          fieldId: 'question_3',
          questionText: '问题3：模拟实验表明，蜂蜜的含水量为多少时，小钢球的下落时间随温度升高而缩短，变化速度较慢？',
          required: true,
          options: [
            { optionId: 'option_a', label: '15%' },
            { optionId: 'option_b', label: '17%' },
            { optionId: 'option_c', label: '19%' },
            { optionId: 'option_d', label: '21%' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：question_3（Q7_变化速度较慢含水量）作答即可推进；本页实验为可选观察（不强制运行）',
          sourceInstanceId: 'question_3',
        },
      ],
    },
    // 逻辑页 13：方案选择与理由（standardPageId: page_12_solution_selection）
    {
      pageId: 'page_12_solution_selection',
      pageType: 'HONEY_CHART_PLAN_DECISION',
      order: 13,
      title: '蜂蜜变稀：选择最佳方案',
      instances: [
        {
          instanceId: 'inst_chart_evidence_1',
          componentId: 'hci.content.block',
          fieldId: 'chart_evidence_1',
          content: {
            title: '温度、含水量与落球时间关系图',
            body: '根据实验结果，小明绘制了温度、含水量与落球时间的关系图（四条系列：含水量 15%/17%/19%/21%，横轴温度 25-45℃，纵轴下落时间秒）。若小钢球在小明家变稀后的蜂蜜中下落时间为2秒，请据图找出所有可能的温度和含水量组合。',
          },
        },
        {
          instanceId: 'inst_solution_selection_instruction',
          componentId: 'hci.content.block',
          fieldId: 'solution_selection_instruction_12_01',
          content: {
            body: '经实验，小明绘制了温度、含水量与落球时间的关系图（见左下角图）。若小钢球在小明家变稀后的蜂蜜中下落时间为2秒，请根据折线图，将所有可能的温度和含水量的组合选入右下方表格中。选择完成后，在你认为最可能的存放环境前点亮⭐，并在下方方框内，简要说明选择该组合的理由。',
          },
        },
        {
          instanceId: 'inst_plan_table',
          componentId: 'hci.content.block',
          fieldId: 'plan_table',
          content: {
            title: '方案选择',
            body: '动态方案表格：新增方案行、每行选择温度（25-45℃）与含水量（15%-21%）、点亮⭐标记最佳、可删除行（ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW 采集；至少一行温度与含水量齐备）。',
          },
        },
        {
          instanceId: 'inst_plan_table_instruction',
          componentId: 'hci.content.block',
          fieldId: 'plan_table_instruction',
          content: {
            body: '点击"新增"按钮可以添加多个方案，点击"删除"按钮可以删去该方案',
          },
        },
        {
          instanceId: 'inst_reason_instruction',
          componentId: 'hci.content.block',
          fieldId: 'reason_instruction',
          content: {
            body: '请解释你为什么选择这些温度和含水量组合（至少4个字）',
          },
        },
        {
          instanceId: 'inst_reason_text',
          componentId: 'hci.text.input',
          fieldId: 'reason_text',
          questionText: '请说明理由',
          required: true,
          placeholder: '请说明你选择该方案的理由',
          presentation: { multiline: true, rows: 2, maxLength: 500 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：plan_table（Q8_方案表格，至少一行温度与含水量齐备）与 reason_text（Q8_理由，至少 4 字，500 字上限）；最佳方案⭐不强制（蜂蜜任务自有规则）',
          sourceInstanceId: 'inst_reason_text',
        },
        {
          kind: 'actionable_object',
          id: 'fact_chart_hover_evidence',
          description: '图表悬停与数据点聚焦记 CHART_HOVER（chart_evidence_1，数据快照含悬停温度与含水量）',
          sourceInstanceId: 'inst_chart_evidence_1',
        },
      ],
    },
    // 逻辑页 14：独立任务完成页（standardPageId: page_13_task_finish）
    {
      pageId: 'page_13_task_finish',
      pageType: 'HONEY_FLOW',
      order: 14,
      title: '任务完成',
      instances: [
        {
          instanceId: 'inst_task_finish_content',
          componentId: 'hci.content.block',
          fieldId: 'task_finish_content_13_01',
          content: {
            title: '任务完成！',
            body: '独立任务完成页（未换装呈现，正文唯一源在 Page14HoneyTaskCompletion 页面实现）：探究结论（蜂蜜变稀与含水量增加有关）与问卷分界提示。',
          },
        },
      ],
      facts: [
        {
          kind: 'system_feedback',
          id: 'fact_task_finish',
          description: '完成页记录任务结束事实，进入本页后经 Flow 完成出口（999）结束任务并进入问卷分界',
          sourceInstanceId: 'inst_task_finish_content',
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
  source: HONEY_TASK_DECLARATION_SOURCE,
};

/**
 * 声明页码绑定：pageId（standardPageId 形态）↔ 蜂蜜 mapping
 * PAGE_CONFIGS 的 subPageNum/stepIndex。导出命令据此生成页面事实的
 * 提交页码；运行时页码仍由 mapping/helper 生成（同一来源）。
 */
export interface HoneyDeclarationPageConfig {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
}

const LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID: Record<string, string> = {
  intro_notice: 'intro_notice',
  page_01_intro: 'honey_intro',
  page_02_question_generation: 'honey_question',
  page_03_factor_selection: 'honey_factor_selection',
  page_04_transition: 'honey_hypothesis',
  page_05_plan_generation: 'honey_design',
  page_06_method_evaluation: 'honey_evaluation',
  page_07_experiment_intro: 'honey_experiment_intro',
  page_08_simulation_explore: 'honey_simulation_explore',
  page_09_experiment_question_1: 'honey_analysis_1',
  page_10_experiment_question_2: 'honey_analysis_2',
  page_11_experiment_question_3: 'honey_analysis_3',
  page_12_solution_selection: 'honey_solution',
  page_13_task_finish: 'honey_task_finish',
};

/** 声明页 → legacy 页身份映射（页面渲染按它取蜂蜜专有部件） */
export function getLegacyPageIdByStandardPageId(standardPageId: string): string | undefined {
  return LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID[standardPageId];
}

/**
 * 页码绑定从蜂蜜 mapping PAGE_CONFIGS 派生（单一来源）：
 * 声明页（standardPageId）→ legacy 页 → subPageNum/stepIndex。
 */
export const HONEY_DECLARATION_PAGE_CONFIGS: HoneyDeclarationPageConfig[] =
  G7_HONEY_TASK_DECLARATION.pages.map(page => {
    const legacyPageId = LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID[page.pageId];
    const mappingConfig = PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
    if (!mappingConfig) {
      throw new Error(
        `[g7-honey-viscosity-experiment] 声明页 ${page.pageId} 缺少 mapping 页码绑定（legacy: ${legacyPageId}）`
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
  return G7_HONEY_TASK_DECLARATION.pages.find(page => page.pageId === standardPageId);
}
