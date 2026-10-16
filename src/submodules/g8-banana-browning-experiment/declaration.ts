import type { TaskDeclaration } from '@shared/assembly/types.ts';
import { PAGE_CONFIGS } from './mapping.ts';

/**
 * 香蕉变黑任务声明（HCI-CP-05 首个真实模块迁移）。
 *
 * 本文件是 g8-banana-browning-experiment 的同源组装配置唯一维护源：
 * 页面结构、字段/选项/素材身份、实验模型引用与页面事实均从本声明
 * 导出（field/content registry、合同包、页面事实由导出命令生成并受
 * sync 测试保护）；页面实现消费本声明渲染（共享交互组件 + banana
 * 专有部件），不再各自维护题干/选项常量。
 *
 * 迁移纪律（票据 AC01/AC02/AC04）：
 * - 14 个映射页 = 1 注意事项页 + 13 科学探究流程页（含独立完成页）；
 *   流程页 pageId/pageType 与 TRACE_PAGE_CONFIGS 的 standardPageId/
 *   page_type 同源（KB canonical 13 页族）。
 * - HCI-CP-13（1.3.0 升版）：pageType 自 KB canonical 拓扑名（A1_NOTICE/
 *   A1_FLOW/B1…/E1 族）改为非保留页型名 BANANA_<拓扑语义>（1:1 映射，
 *   零语义损失）。原因：BE-02 冻结保留集 HciStage1Algorithm.java:36-41
 *   拒绝 science-inquiry v2.2 固定拓扑名（复用 → 真实页全部
 *   ALGORITHM_PAGE_MISMATCH，BE-08 发现 1）；用户 2026-10-13 终裁选项 A
 *   （CP 升版包改名，BE-02 保留名契约不动）。命名遵循代表模块包
 *   HCI_、G4_ 前缀形态；KB canonical 族拓扑词汇保留在语义段。
 * - 题干、素材、页序、必答与实验次数规则原样保留：必答字段以页面
 *   事实记录（fact_required_fields），实验页不设置必做次数。
 * - 模型参数、计算与结果只使用香蕉任务内容（models/ 目录）。
 * - banana 专有部件（聊天动画、资料弹层、方案图表/动态表格）在声明
 *   中登记内容身份（content 实例承载素材清单），页面用专有实现渲染，
 *   保持既有 CONTENT_ACTIVATE/OPEN_MODAL/ADD_ROW 等采集语义。
 */
const BANANA_TASK_DECLARATION_SOURCE = {
  repo: 'cp',
  path: 'src/submodules/g8-banana-browning-experiment/declaration.ts',
} as const;

export const G8_BANANA_TASK_DECLARATION: TaskDeclaration = {
  moduleId: 'g8-banana-browning-experiment',
  moduleName: '8年级香蕉变黑科学探究',
  // HCI-CP-13：1.2.0 → 1.3.0——pageType 全量改为非保留页型名（见文件头
  // 迁移纪律 HCI-CP-13 条目；页面结构/题干/素材零变化，发布身份随页型
  // 改名重算）。
  // 1.3.1：恢复资料阅读原题的六个因素选项，保留既有四项身份。
  declarationVersion: '1.3.1',
  taskFamily: 'science_inquiry_13page',
  pages: [
    // 逻辑页 1：注意事项（legacy 计时器/复选框页，无 L2 trace 配置）
    {
      pageId: 'intro_notice',
      pageType: 'BANANA_NOTICE',
      order: 1,
      title: '注意事项',
      instances: [
        {
          instanceId: 'inst_notice_content',
          componentId: 'hci.content.block',
          fieldId: 'notice_content',
          content: {
            title: '8年级香蕉变黑科学探究',
            body: '本次任务主题为香蕉变黑，预计用时 {taskDurationMinutes} 分钟，请合理安排时间。请按顺序完成所有页面，先认真阅读说明，再进入后续探究内容。不要在准备不足时提前进入下一页，以免影响后续作答与操作记录。如遇到设备或页面异常，请保持当前页面并及时示意老师。',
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
      pageType: 'BANANA_FLOW',
      order: 2,
      title: '香蕉变黑',
      instances: [
        {
          instanceId: 'inst_intro_content',
          componentId: 'hci.content.block',
          fieldId: 'intro_content',
          content: {
            title: '香蕉变黑',
            body: '情景介绍页（未换装呈现，正文唯一源在 Page02BananaBrowning 页面实现）：香蕉很快变坏的情景引入，配 SVG 场景与探索邀请。',
            materials: ['04-1.png', '04-2.png'],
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
      pageType: 'BANANA_TEXT_SINGLE',
      order: 3,
      title: '香蕉的奥秘',
      instances: [
        {
          instanceId: 'inst_chat_dialogue',
          componentId: 'hci.content.block',
          fieldId: 'chat_dialogue',
          content: {
            title: '小明和妈妈的对话',
            body: '回来啦？手里拿着香蕉，怎么不吃呀？|正准备吃呢，可拿起来一看，香蕉皮上好多黑斑。上次您买回来的那串，放了好几天都没这么快变黑。|我看看…还真是，好几块呢。是不是放太久了？还是被什么东西压到了？|没有啊，买回来就正常放在果盘里，也没磕着碰着。时间也不长，我剥开看了，里面果肉好好的，一点没坏。|果肉没事说明还没坏。不过皮黑得这么快，确实有点奇怪。|对啊，那这次香蕉为什么黑得这么快呢？|这我也不太清楚。要不你去查查资料，做个小实验？弄明白了也跟我说说。',
            materials: ['mamaT.png', 'xiaomingT.png'],
          },
        },
        {
          instanceId: 'inst_input_question_1',
          componentId: 'hci.text.input',
          fieldId: 'input_question_1',
          questionText: '根据左侧对话，请写出接下来小明要探究的科学问题？',
          required: true,
          placeholder: '请在此处输入你的回答。',
          presentation: { multiline: true, rows: 4, maxLength: 200 },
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
          description: '对话内容身份 chat_bubble_02_01..chat_bubble_02_05 与 instruction_text_02_01（前 5 条气泡可点击/滚动采集）',
          sourceInstanceId: 'inst_chat_dialogue',
        },
      ],
    },
    // 逻辑页 4：资料阅读与因素选择（standardPageId: page_03_factor_selection）
    {
      pageId: 'page_03_factor_selection',
      pageType: 'BANANA_INFO_SELECTION',
      order: 4,
      title: '香蕉变黑：资料阅读',
      instances: [
        {
          instanceId: 'inst_factor_card_1',
          componentId: 'hci.content.block',
          fieldId: 'factor_card_1',
          content: { title: '香蕉变色之谜', body: '香蕉皮和果肉中含有多酚类物质和多酚氧化酶，被碰伤挤压后接触氧气生成黑色素（素材 xjbs01/xjbs02）。' },
        },
        {
          instanceId: 'inst_factor_card_2',
          componentId: 'hci.content.block',
          fieldId: 'factor_card_2',
          content: { title: '香蕉种植分布图', body: '香蕉种植分布与产区气候素材（BananaDistributionMap）。' },
        },
        {
          instanceId: 'inst_factor_card_3',
          componentId: 'hci.content.block',
          fieldId: 'factor_card_3',
          content: { title: '香蕉网店评论区', body: '用户评价与商家回复：果皮破损后的黑斑是自然现象，果肉完好可食用（素材 xjbs11/xjbs03）。' },
        },
        {
          instanceId: 'inst_factor_card_4',
          componentId: 'hci.content.block',
          fieldId: 'factor_card_4',
          content: { title: '果店员工宝典', body: '保鲜膜包一包：包上保鲜膜能隔绝空气，香蕉熟得慢，皮也没那么容易变黑。\n皮上喷点水：太干会使香蕉失水，口感变差，甜度下降。喷点水保持湿度更好。\n温度别太冷也别太热：太冷会冻伤，果肉变黑变硬；太热熟得快，也容易发黑。常温阴凉处最适合。' },
        },
        {
          instanceId: 'inst_factor_card_5',
          componentId: 'hci.content.block',
          fieldId: 'factor_card_5',
          content: { title: '香蕉"泡药"真相', body: '网传浸泡液体实为国家批准的香蕉保鲜剂，低毒易降解（素材 xjbs06）。' },
        },
        {
          instanceId: 'inst_reading_instruction',
          componentId: 'hci.content.block',
          fieldId: 'reading_instruction',
          content: {
            body: '为探索影响香蕉变黑的因素，小明搜集了左侧的五条资料。请点击并查看资料，思考香蕉变黑可能与以下哪些因素有关？单击选择你认为正确的选项，再次点击可取消选择（可多选）。',
          },
        },
        {
          instanceId: 'inst_factor_selection',
          componentId: 'hci.choice.multi',
          fieldId: 'factor_selection',
          questionText: '香蕉变黑可能与以下哪些因素有关？（单击选择你认为正确的选项，再次点击可取消选择，可多选）',
          required: true,
          options: [
            { optionId: 'option_a', label: '环境温度' },
            { optionId: 'option_b', label: '环境湿度' },
            { optionId: 'option_c', label: '香蕉形状' },
            { optionId: 'option_d', label: '香蕉品种' },
            { optionId: 'option_e', label: '磕碰损伤' },
            { optionId: 'option_f', label: '香蕉甜度' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：factor_selection（Q2_影响因素，至少一项选择）',
          sourceInstanceId: 'inst_factor_selection',
        },
        {
          kind: 'actionable_object',
          id: 'fact_material_cards',
          description: '五条资料以弹层查看（OPEN_MODAL/CLOSE_MODAL 采集 factor_card_1..factor_card_5），查看资料是回答因素选择的前置材料',
        },
      ],
    },
    // 逻辑页 5：假设/任务过渡（standardPageId: page_04_transition）
    {
      pageId: 'page_04_transition',
      pageType: 'BANANA_FLOW',
      order: 5,
      title: '香蕉变黑',
      instances: [
        {
          instanceId: 'inst_transition_content',
          componentId: 'hci.content.block',
          fieldId: 'transition_content',
          content: {
            title: '对比发现',
            body: '过渡页（未换装呈现，正文唯一源在 Page05BananaBrowning 页面实现）：小明（海南香蕉/2℃）与妈妈（菲律宾香蕉/10℃）对比引出品种与温度假设。',
            materials: ['04-1.png', '04-2.png'],
          },
        },
      ],
      facts: [
        {
          kind: 'system_feedback',
          id: 'fact_transition_comparison',
          description: '小明（海南香蕉/2℃）与妈妈（菲律宾香蕉/10℃）的对比为系统呈现材料，引出品种与温度两个待验证因素',
          sourceInstanceId: 'inst_transition_content',
        },
      ],
    },
    // 逻辑页 6：测量方案设计（standardPageId: page_05_plan_generation）
    {
      pageId: 'page_05_plan_generation',
      pageType: 'BANANA_TEXT_MULTI_PARALLEL',
      order: 6,
      title: '香蕉变黑：方案设计',
      instances: [
        {
          instanceId: 'inst_plan_instruction',
          componentId: 'hci.content.block',
          fieldId: 'plan_generation_instruction',
          content: {
            body: '为验证小明的猜想，首先需要确定如何判断香蕉变黑的程度。通过查阅资料，小明发现可以用香蕉表皮黑变区域面积占总果皮表面积的百分比（简称"黑变比例"）来衡量。请你帮小明想一想，有哪些方法可以测量黑变比例。请提出三个可能的想法，简要写在下方方框内。',
          },
        },
        {
          instanceId: 'inst_input_idea_1',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_1',
          questionText: '请提出测量黑变比例的想法1',
          required: true,
          placeholder: '请输入你的想法。',
          presentation: { multiline: true, maxLength: 300 },
        },
        {
          instanceId: 'inst_input_idea_2',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_2',
          questionText: '请提出测量黑变比例的想法2',
          required: true,
          placeholder: '请输入你的想法。',
          presentation: { multiline: true, maxLength: 300 },
        },
        {
          instanceId: 'inst_input_idea_3',
          componentId: 'hci.text.input',
          fieldId: 'input_idea_3',
          questionText: '请提出测量黑变比例的想法3',
          required: true,
          placeholder: '请输入你的想法。',
          presentation: { multiline: true, maxLength: 300 },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：input_idea_1、input_idea_2、input_idea_3（Q3a/Q3b/Q3c 想法，非空；三字段独立作答）',
          sourceInstanceId: 'inst_input_idea_1',
        },
      ],
    },
    // 逻辑页 7：测量方案评估（standardPageId: page_06_method_evaluation）
    {
      pageId: 'page_06_method_evaluation',
      pageType: 'BANANA_TEXT_MATRIX_EVALUATION',
      order: 7,
      title: '香蕉变黑：方案评估',
      instances: [
        {
          instanceId: 'inst_method_evaluation_instruction',
          componentId: 'hci.content.block',
          fieldId: 'method_evaluation_instruction',
          content: {
            body: '小明提出了以下三种评估香蕉黑变比例的方法。请分析三种方法的优缺点，并写在相应的方框内。',
          },
        },
        {
          instanceId: 'inst_method_material_1',
          componentId: 'hci.content.block',
          fieldId: 'method_material_1',
          content: {
            title: '图像法',
            body: '取一根变黑的香蕉，用手机从多个角度拍摄，然后使用相关软件计算照片中黑色像素所占的比例。（素材 xjbs07）',
          },
        },
        {
          instanceId: 'inst_method_material_2',
          componentId: 'hci.content.block',
          fieldId: 'method_material_2',
          content: {
            title: '网格法',
            body: '取一根变黑的香蕉，将表皮展开，用透明网格板覆盖在表面，统计变黑的网格数占总网格数的比例。（素材 xjbs08）',
          },
        },
        {
          instanceId: 'inst_method_material_3',
          componentId: 'hci.content.block',
          fieldId: 'method_material_3',
          content: {
            title: '称重法',
            body: '取一根变黑的香蕉，用电子秤称出整根香蕉皮的重量，然后沿变黑与未变黑的交界处切割，将黑色部分单独再称重，计算黑色部分重量与总皮重的比例。（素材 xjbs09）',
          },
        },
        {
          instanceId: 'inst_method_1_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_1_advantage',
          questionText: '图像法的优点',
          required: true,
          placeholder: '请填写此方法的优点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_1_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_1_disadvantage',
          questionText: '图像法的缺点',
          required: true,
          placeholder: '请填写此方法的缺点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_2_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_2_advantage',
          questionText: '网格法的优点',
          required: true,
          placeholder: '请填写此方法的优点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_2_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_2_disadvantage',
          questionText: '网格法的缺点',
          required: true,
          placeholder: '请填写此方法的缺点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_3_advantage',
          componentId: 'hci.text.input',
          fieldId: 'method_3_advantage',
          questionText: '称重法的优点',
          required: true,
          placeholder: '请填写此方法的优点...',
          presentation: { multiline: true },
        },
        {
          instanceId: 'inst_method_3_disadvantage',
          componentId: 'hci.text.input',
          fieldId: 'method_3_disadvantage',
          questionText: '称重法的缺点',
          required: true,
          placeholder: '请填写此方法的缺点...',
          presentation: { multiline: true },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：method_1_advantage、method_1_disadvantage、method_2_advantage、method_2_disadvantage、method_3_advantage、method_3_disadvantage（Q4a-Q4f，非空；各字段独立状态）',
          sourceInstanceId: 'inst_method_1_advantage',
        },
      ],
    },
    // 逻辑页 8：实验介绍/过渡（standardPageId: page_07_experiment_intro）
    {
      pageId: 'page_07_experiment_intro',
      pageType: 'BANANA_FLOW',
      order: 8,
      title: '香蕉变黑：开启探索之旅',
      instances: [
        {
          instanceId: 'inst_experiment_intro_content',
          componentId: 'hci.content.block',
          fieldId: 'experiment_intro_content',
          content: {
            body: '实验介绍页（未换装呈现，正文唯一源在 Page08BananaBrowning 页面实现）：图像法测量方案陈述与探索之旅邀请，含香蕉变黑阶段动画（素材 XMQS.png）。',
          },
        },
      ],
      facts: [
        {
          kind: 'system_feedback',
          id: 'fact_intro_animation',
          description: '香蕉变黑阶段动画为系统演示（自动循环播放），与学生操作区分；本页无必答字段',
          sourceInstanceId: 'inst_experiment_intro_content',
        },
      ],
    },
    // 逻辑页 9：自由实验探索（standardPageId: page_08_simulation_explore）
    {
      pageId: 'page_08_simulation_explore',
      pageType: 'BANANA_SIMULATION_ONLY',
      order: 9,
      title: '香蕉变黑：模拟实验',
      instances: [
        {
          instanceId: 'inst_experiment_steps',
          componentId: 'hci.content.block',
          fieldId: 'experiment_steps_instruction',
          content: {
            title: '模拟实验步骤如下：',
            body: '准备产自菲律宾和海南的香蕉各3根，确保成熟度相近、表皮完好，分别放入6个恒温箱中；\n将恒温箱分为三组，温度分别设为2℃、10℃、18℃，每组各放一根菲律宾香蕉和一根海南香蕉；\n每隔三天为香蕉拍照，用软件计算并记录香蕉黑变比例。',

          },
        },
        {
          instanceId: 'inst_experiment_operation_guide',
          componentId: 'hci.content.block',
          fieldId: 'experiment_operation_guide',
          content: {
            title: '【说明】右侧为实验互动界面：',
            body: '单击+/-按钮可调整香蕉储存天数。\n设好天数后，单击开始实验，恒温箱下方框内显示黑变百分比。\n单击重置可重新开始。',
          },
        },
        {
          instanceId: 'banana_browning',
          componentId: 'hci.experiment.simulation',
          fieldId: 'banana_browning_experiment',
          questionText: '香蕉变黑模拟实验：单击 +/− 按钮调整香蕉储存天数，设好天数后单击开始实验，恒温箱下方框内显示黑变百分比；单击重置可重新开始。',
          experimentModel: { modelId: 'model.banana-browning', modelVersion: '1.0.0' },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_no_required_runs',
          description: '实验可自由运行与重置，无必做次数、无正确性门槛（不新增规则）',
          sourceInstanceId: 'banana_browning',
        },
        {
          kind: 'system_feedback',
          id: 'fact_result_display',
          description: '黑变结果画面由系统呈现；实验事件仅在学生修改天数/运行/重置时记录（SET_EXP_PARAM/EXECUTE_EXP/RESET_EXP）',
          sourceInstanceId: 'banana_browning',
        },
      ],
    },
    // 逻辑页 10：实验问题一（standardPageId: page_09_experiment_question_1）
    {
      pageId: 'page_09_experiment_question_1',
      pageType: 'BANANA_SIMULATION_QUESTION',
      order: 10,
      title: '香蕉变黑：模拟实验',
      instances: [
        {
          instanceId: 'inst_question_1_instruction',
          componentId: 'hci.content.block',
          fieldId: 'question_1_instruction',
          content: {
            body: '请通过左侧的模拟实验，探索并回答以下3个问题。',
          },
        },
        {
          instanceId: 'banana_browning',
          componentId: 'hci.experiment.simulation',
          fieldId: 'banana_browning_experiment',
          questionText: '香蕉变黑模拟实验：单击 +/− 按钮调整香蕉储存天数，设好天数后单击开始实验，恒温箱下方框内显示黑变百分比；单击重置可重新开始。',
          experimentModel: { modelId: 'model.banana-browning', modelVersion: '1.0.0' },
        },
        {
          instanceId: 'question_1',
          componentId: 'hci.choice.single',
          fieldId: 'question_1',
          questionText: '问题1：在模拟实验中，2℃条件下储存的海南香蕉，从开始到完全变黑需要多长时间？',
          required: true,
          options: [
            { optionId: 'option_a', label: '3天' },
            { optionId: 'option_b', label: '6天' },
            { optionId: 'option_c', label: '9天' },
            { optionId: 'option_d', label: '12天' },
            { optionId: 'option_e', label: '15天' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答条件：question_1（Q5 海南香蕉变黑时间）作答且本页发生过 EXECUTE_EXP（先实验后作答）',
          sourceInstanceId: 'question_1',
        },
      ],
    },
    // 逻辑页 11：实验问题二（standardPageId: page_10_experiment_question_2）
    {
      pageId: 'page_10_experiment_question_2',
      pageType: 'BANANA_SIMULATION_QUESTION',
      order: 11,
      title: '香蕉变黑：模拟实验',
      instances: [
        {
          instanceId: 'inst_question_2_instruction',
          componentId: 'hci.content.block',
          fieldId: 'question_2_instruction',
          content: {
            body: '请通过左侧的模拟实验，探索并回答以下3个问题。',
          },
        },
        {
          instanceId: 'banana_browning',
          componentId: 'hci.experiment.simulation',
          fieldId: 'banana_browning_experiment',
          questionText: '香蕉变黑模拟实验：单击 +/− 按钮调整香蕉储存天数，设好天数后单击开始实验，恒温箱下方框内显示黑变百分比；单击重置可重新开始。',
          experimentModel: { modelId: 'model.banana-browning', modelVersion: '1.0.0' },
        },
        {
          instanceId: 'question_2',
          componentId: 'hci.choice.single',
          fieldId: 'question_2',
          questionText: '问题2：模拟实验表明，哪个品种的香蕉更适合在常温下储存？',
          required: true,
          options: [
            { optionId: 'option_a', label: '海南香蕉' },
            { optionId: 'option_b', label: '菲律宾香蕉' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答条件：question_2（Q6 常温储存品种）作答且本页发生过 EXECUTE_EXP（先实验后作答）',
          sourceInstanceId: 'question_2',
        },
      ],
    },
    // 逻辑页 12：实验问题三（standardPageId: page_11_experiment_question_3）
    {
      pageId: 'page_11_experiment_question_3',
      pageType: 'BANANA_SIMULATION_QUESTION',
      order: 12,
      title: '香蕉变黑：模拟实验',
      instances: [
        {
          instanceId: 'inst_question_3_instruction',
          componentId: 'hci.content.block',
          fieldId: 'question_3_instruction',
          content: {
            body: '请通过左侧的模拟实验，探索并回答以下3个问题。',
          },
        },
        {
          instanceId: 'banana_browning',
          componentId: 'hci.experiment.simulation',
          fieldId: 'banana_browning_experiment',
          questionText: '香蕉变黑模拟实验：单击 +/− 按钮调整香蕉储存天数，设好天数后单击开始实验，恒温箱下方框内显示黑变百分比；单击重置可重新开始。',
          experimentModel: { modelId: 'model.banana-browning', modelVersion: '1.0.0' },
        },
        {
          instanceId: 'question_3',
          componentId: 'hci.choice.single',
          fieldId: 'question_3',
          questionText: '问题3：在模拟实验中，菲律宾香蕉在不同温度下储存时，黑变速度变化最平缓的是哪种温度条件？',
          required: true,
          options: [
            { optionId: 'option_a', label: '2℃' },
            { optionId: 'option_b', label: '10℃' },
            { optionId: 'option_c', label: '18℃' },
          ],
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答条件：question_3（Q7 平缓温度）作答且本页发生过 EXECUTE_EXP（先实验后作答）',
          sourceInstanceId: 'question_3',
        },
      ],
    },
    // 逻辑页 13：方案选择与理由（standardPageId: page_12_solution_selection）
    {
      pageId: 'page_12_solution_selection',
      pageType: 'BANANA_CHART_PLAN_DECISION',
      order: 13,
      title: '方案选择',
      instances: [
        {
          instanceId: 'inst_chart_evidence_1',
          componentId: 'hci.content.block',
          fieldId: 'chart_note_12_01',
          content: {
            title: '香蕉储存温度、时长与黑变比例关系图',
            body: '根据实验结果，小明绘制了香蕉储存温度、时长与黑变比例的关系图（六条系列：2℃/10℃/18℃ × 海南/菲律宾，横轴储存天数 0-15，纵轴黑变比例 0-100%）。查阅资料得知，为保持口感，香蕉黑变比例不宜超过30%。',
          },
        },
        {
          instanceId: 'inst_solution_selection_instruction',
          componentId: 'hci.content.block',
          fieldId: 'solution_selection_instruction',
          content: {
            body: '根据实验结果，小明绘制了香蕉储存温度、时长与黑变比例的关系图（见左下角图）。查阅资料得知，为保持口感，香蕉黑变比例不宜超过30%。小明计划为家庭聚会储备香蕉，需至少储存12天。请将所有符合条件的香蕉品种及对应温度选入右下方表格，并在你认为最合适的方案前点亮★，然后在下方方框内，简要说明理由。',
          },
        },
        {
          instanceId: 'inst_plan_table',
          componentId: 'hci.content.block',
          fieldId: 'plan_table',
          content: {
            title: '方案选择',
            body: '动态方案表格：新增方案行、每行选择品种（海南香蕉/菲律宾香蕉）与温度（2℃/10℃/18℃）、点亮★标记最优、可删除行（ADD_ROW/SET_PLAN_PARAM/SELECT_BEST/DELETE_ROW 采集）。',
          },
        },
        {
          instanceId: 'inst_reason_text',
          componentId: 'hci.text.input',
          fieldId: 'reason_text',
          questionText: '请说明理由',
          required: true,
          placeholder: '请在此处输入你的回答。',
          presentation: { multiline: true },
        },
      ],
      facts: [
        {
          kind: 'constraint',
          id: 'fact_required_fields',
          description: '必答字段：plan_table（Q8_方案表格，至少一行已选品种与温度）、最优方案（★标记）与 reason_text（Q8_理由，非空）',
          sourceInstanceId: 'inst_reason_text',
        },
        {
          kind: 'actionable_object',
          id: 'fact_chart_hover_evidence',
          description: '图表悬停达到阈值记 CHART_HOVER（chart_evidence_1，数据快照含悬停天数与系列值）',
          sourceInstanceId: 'inst_chart_evidence_1',
        },
      ],
    },
    // 逻辑页 14：独立任务完成页（standardPageId: page_13_task_finish）
    {
      pageId: 'page_13_task_finish',
      pageType: 'BANANA_FLOW',
      order: 14,
      title: '任务完成',
      instances: [
        {
          instanceId: 'inst_task_finish_content',
          componentId: 'hci.content.block',
          fieldId: 'task_finish_content',
          content: {
            title: '任务完成！',
            body: '独立任务完成页（未换装呈现，正文唯一源在 Page14TaskCompletion 页面实现）：探究结论致谢画面（素材 xjbs12.jpg）。',
          },
        },
      ],
      facts: [
        {
          kind: 'system_feedback',
          id: 'fact_task_finish',
          description: '完成页记录任务结束事实（task_finish：completion_source=task_completion_page），进入本页后经 Flow 完成出口（999）结束任务',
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
  source: BANANA_TASK_DECLARATION_SOURCE,
};

/**
 * 声明页码绑定：pageId（standardPageId 形态）↔ banana mapping
 * PAGE_CONFIGS 的 subPageNum/stepIndex。导出命令据此生成页面事实的
 * 提交页码；运行时页码仍由 mapping/helper 生成（同一来源）。
 */
export interface BananaDeclarationPageConfig {
  pageId: string;
  subPageNum: number;
  stepIndex: number;
}

const LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID: Record<string, string> = {
  intro_notice: 'intro_notice',
  page_01_intro: 'page_02_banana_browning',
  page_02_question_generation: 'banana_mystery',
  page_03_factor_selection: 'banana_browning_reading',
  page_04_transition: 'page_05_banana_browning',
  page_05_plan_generation: 'banana_browning_design',
  page_06_method_evaluation: 'banana_browning_evaluation',
  page_07_experiment_intro: 'page_08_banana_browning',
  page_08_simulation_explore: 'banana_browning_simulation_main',
  page_09_experiment_question_1: 'simulation_question_1',
  page_10_experiment_question_2: 'simulation_question_2',
  page_11_experiment_question_3: 'simulation_question_3',
  page_12_solution_selection: 'solution_selection',
  page_13_task_finish: 'task_completion',
};

/** 声明页 → legacy 页身份映射（页面渲染按它取 banana 专有部件） */
export function getLegacyPageIdByStandardPageId(standardPageId: string): string | undefined {
  return LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID[standardPageId];
}

/**
 * 页码绑定从 banana mapping PAGE_CONFIGS 派生（单一来源）：
 * 声明页（standardPageId）→ legacy 页 → subPageNum/stepIndex。
 */
export const BANANA_DECLARATION_PAGE_CONFIGS: BananaDeclarationPageConfig[] =
  G8_BANANA_TASK_DECLARATION.pages.map(page => {
    const legacyPageId = LEGACY_PAGE_ID_BY_STANDARD_PAGE_ID[page.pageId];
    const mappingConfig = PAGE_CONFIGS.find(config => config.pageId === legacyPageId);
    if (!mappingConfig) {
      throw new Error(
        `[g8-banana-browning-experiment] 声明页 ${page.pageId} 缺少 mapping 页码绑定（legacy: ${legacyPageId}）`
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
  return G8_BANANA_TASK_DECLARATION.pages.find(page => page.pageId === standardPageId);
}
