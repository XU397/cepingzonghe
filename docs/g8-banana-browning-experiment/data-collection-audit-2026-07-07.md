# 香蕉变黑子模块当前数据采集现状审计

审计日期：2026-07-07  
范围：`src/submodules/g8-banana-browning-experiment/`，只做现状审计，不改运行代码。  
标准参照：KB `标准/子模块构建标准/science-inquiry-13page-trace-contract-v2.3.md`，以及 cp 本地 `docs/子模块数据上报规范/page_type_contracts/*.md`。  
代码事实：当前 runtime 有 14 个页面；`intro_notice` 是 hidden notice/legacy 提交页，不在 L2 13 页标准内。本表覆盖 `TRACE_PAGE_CONFIGS` 中的 13 个 L2 trace 页（runtime 第 2-14 页）。

## 0. 总体结论

- 当前香蕉变黑子模块已经接入 L2 trace 生命周期：页面进入由 `useTracePageStart` 发 `START_PAGE` 并启动 `PAGE_IDLE` collector；页面交互通过 shared trace logger 发标准事件；成功下一页由 `Component.handleFrameNext` 拼入 `SUBMIT_ATTEMPT(success)`；校验阻断时写 `SUBMIT_ATTEMPT(blocked)`；完成页发 `TASK_FINISH`。
- 13 个标准页都有 operationList fixture；目录为 `docs/子模块数据上报规范/engineering_contracts/acceptance_cases/`。额外有 Page02 idle fixture、Page08 direct-skip fixture、Page08 must-execute blocked/rescue fixture。
- 当前 schema/validator 支持 v2.2 L2 事件枚举，不会阻止在现有枚举内新增 P1 上报点；但它主要校验事件结构/枚举/registry，不按 page_type 强制校验“某页必须出现哪些事件”。因此 P0 缺失不会天然被 schema 拦下。
- 全局缺口：`PAGE_HIDDEN` / `PAGE_VISIBLE` schema 支持但当前没有发射；`CONTENT_EXPOSE` / `CONTENT_VIEW` / `CHAT_VIEWPORT_ENTER` / `CHAT_VIEWPORT_LEAVE` schema 支持但当前页面基本未发射；`PAGE_IDLE` 是条件聚合事件，只有可见且窗口聚焦且 5s 无有效交互时出现，fixtures 不是每页都覆盖。
- 研究侧需要特别判断的边界：Page08 banana 当前允许 direct skip（`page08_direct_skip.json`），没有 `required_experiment_count`；D2 问题页虽然校验必须做一次 `EXECUTE_EXP`，但如果只缺实验不缺选项，`SUBMIT_ATTEMPT(blocked).metadata.missing_fields` 当前为空。

## 1. 公共事件字段口径

- `START_PAGE`：页面渲染并可交互时触发；`value.page_id` 为标准页 ID，`value.page_type` 为 page_type；`metadata` 含 schema/field/content/rule version+hash、`page_index`、`legacy_page_id`，提交构造时补 `flow_context`。
- `PAGE_IDLE`：页面可见、窗口聚焦、无有效交互超过 `PAGE_IDLE_THRESHOLD_MS=5000` 后由 collector 聚合；关键字段 `idle_duration_ms`、`idle_phase`（`initial_before_first_action` / `after_blocked_submit` / `between_effective_events`）、`page_visible`、`window_focused`、`threshold_ms`。
- `SUBMIT_ATTEMPT`：点击下一页/提交时触发；关键字段 `submit_attempt_id`、`validation_status`（`success` / `blocked` / `auto` / `timeout` / `none`）、`metadata.submit_trigger`、`metadata.missing_fields`。
- 文本事件：`TEXT_FOCUS` / `TEXT_CHANGE` / `TEXT_BLUR`；关键字段 `field_id`、`value_before`、`value_after`（`TEXT_CHANGE` 默认不逐字上报，`value_after=null`）、`char_count_*`、`char_delta`、`flush_reason`、页面自带 `source_answer_key` / `field_label`。
- 资料/内容事件：`CHAT_SCROLL` 记录 `scroll_delta`、`scroll_direction`、`visible_content_ids_before/after`、`phase`；`CONTENT_ACTIVATE` 记录 `content_id`、激活来源/停留；`OPEN_MODAL` / `CLOSE_MODAL` 记录 `content_id`、`dwell_ms` 和材料卡来源。
- 选择事件：`CHECKBOX_TOGGLE` 记录 `field_id=factor_selection`、`question_id`、`option_id`、`value_before/after`、`selected_count`；`SELECT_ANSWER` 记录 `question_id`、`option_id`、`option_text`、题序。
- 模拟实验事件：`SET_EXP_PARAM` 记录 `param_id=exp_param_days`、`param_name=days`、前后值和 `param_snapshot`；`EXECUTE_EXP` 记录 `exp_run_id`、`param_snapshot`、`result_snapshot`、`run_seq`；`RESET_EXP` 记录 `param_snapshot_before_reset`、`reset_count`。
- 方案决策事件：`CHART_HOVER` 记录 `chart_id`、`point_id`、`hover_ms`、`data_snapshot`；`ADD_ROW` / `DELETE_ROW` / `SET_PLAN_PARAM` / `SELECT_BEST` 记录 `field_id=plan_table`、`row_id`、`param_id`、行快照或最佳方案切换。

## 2. 每页当前数据采集现状表

| # | runtime page_id -> standard page_id | page_type | 当前已上报/可上报 L2 事件与触发条件 | operationList 样例 | 对照 v2.3 的 P0 缺口/风险 | 当前 schema 对 P1 的支持 |
|---|---|---|---|---|---|---|
| 1 | `page_02_banana_browning` -> `page_01_intro` | `A1_FLOW` | `START_PAGE`：进入页；`PAGE_IDLE`：5s idle 条件满足；`SUBMIT_ATTEMPT(success)`：下一页。关键字段为 common page metadata、`missing_fields=[]`。 | `page01_intro_flow.json` | `PAGE_HIDDEN`/`PAGE_VISIBLE` 未发；`PAGE_IDLE` 只条件出现，fixture 未覆盖 idle。 | 已支持现有 P1 枚举；新增 visibility/content/timer 事件可用 `emit`，但缺便捷 logger。 |
| 2 | `banana_mystery` -> `page_02_question_generation` | `B1_TEXT_SINGLE` | `START_PAGE`：含 Page02 start metadata；`CHAT_SCROLL`：聊天区滚动；`CONTENT_ACTIVATE`：点击聊天气泡；`TEXT_FOCUS/CHANGE/BLUR`：`input_question_1`；`SUBMIT_ATTEMPT(success/blocked)`；`PAGE_IDLE`。 | `page02_question_generation.json`、`page02_page_idle.json` | `CONTENT_EXPOSE` 未发；`CHAT_VIEWPORT_ENTER/LEAVE` 未发；visibility 未发。默认可见内容主要靠 `START_PAGE.initial_visible_content_ids` 表达。 | schema 已含 `CONTENT_EXPOSE`、`CONTENT_VIEW`、`CHAT_VIEWPORT_*`、visibility；可加 P1，无需扩 enum。 |
| 3 | `banana_browning_reading` -> `page_03_factor_selection` | `C1_INFO_SELECTION` | `START_PAGE`；`OPEN_MODAL`：打开材料卡；`CLOSE_MODAL`：关闭材料卡，含 `dwell_ms`；`CHECKBOX_TOGGLE`：因素多选，含 `option_id`、前后选项、`selected_count`；`SUBMIT_ATTEMPT(success/blocked)`；`PAGE_IDLE`。 | `page03_factor_selection.json` | visibility 未发；内容曝光/激活未发（当前只 modal open/close）。P0 选择与 modal 能力已具备。 | schema 支持 `CONTENT_EXPOSE/ACTIVATE`、visibility；如研究要补材料卡曝光可直接使用现有枚举。 |
| 4 | `page_05_banana_browning` -> `page_04_transition` | `A1_FLOW` | `START_PAGE`；`PAGE_IDLE` 条件出现；`SUBMIT_ATTEMPT(success)`。 | `page04_transition_flow.json` | visibility 未发；idle fixture 未覆盖。 | 同 A1。 |
| 5 | `banana_browning_design` -> `page_05_plan_generation` | `B2_TEXT_MULTI_PARALLEL` | `START_PAGE`；`TEXT_FOCUS/CHANGE/BLUR`：`input_idea_1/2/3`；`CONTENT_ACTIVATE`：方案说明区 hover/touch 达阈值；`SUBMIT_ATTEMPT(success/blocked)`；`PAGE_IDLE`。关键字段含 `field_id`、`source_answer_key`、`field_label`。 | `page05_multi_idea_generation.json` | `CONTENT_EXPOSE`、visibility 未发；TEXT 三框能力具备。 | schema 支持内容/visibility P1；文本事件已在 enum/validator 内。 |
| 6 | `banana_browning_evaluation` -> `page_06_method_evaluation` | `B3_TEXT_MATRIX_EVALUATION` | `START_PAGE`；`TEXT_FOCUS/CHANGE/BLUR`：6 个方法优/缺点字段；`CONTENT_ACTIVATE`：三种方法材料 hover/touch；`SUBMIT_ATTEMPT(success/blocked)`；`PAGE_IDLE`。关键字段含 `method_*_advantage/disadvantage` 对应 field、`source_answer_key`、`field_label`。 | `page06_method_evaluation.json` | `CONTENT_EXPOSE`、visibility 未发；如果研究需要 `method_slot/evaluation_side` 作为显式 metadata，当前主要依赖 field_id/field_label，不一定显式写入。 | schema 支持补充 metadata；事件枚举不需变。 |
| 7 | `page_08_banana_browning` -> `page_07_experiment_intro` | `A1_FLOW` | `START_PAGE`；`PAGE_IDLE` 条件出现；`SUBMIT_ATTEMPT(success)`。 | `page07_experiment_intro.json` | visibility 未发；idle fixture 未覆盖。 | 同 A1。 |
| 8 | `banana_browning_simulation_main` -> `page_08_simulation_explore` | `D1_SIMULATION_ONLY` | `START_PAGE`；`SET_EXP_PARAM`：调整天数；`EXECUTE_EXP`：点击开始实验；`RESET_EXP`：点击重置；`SUBMIT_ATTEMPT(success/blocked)`；`PAGE_IDLE`。关键字段含 `exp_param_days`、`exp_run_id`、参数/结果快照。 | `page08_direct_skip.json`；`page08_must_execute_exp.json` 是 blocked/rescue 标准样例，但 banana 当前仍允许 direct skip。 | 严格读 v2.3 D1 最低集时，direct-skip 路径不会有 `SET_EXP_PARAM/EXECUTE_EXP`；banana 当前未声明 `required_experiment_count`。visibility 未发。 | schema 支持 D1 现有事件；若要加 required-count 只需本地配置/校验，不进 payload/schema。 |
| 9 | `simulation_question_1` -> `page_09_experiment_question_1` | `D2_SIMULATION_QUESTION` | `START_PAGE`；SimulationPanel 发 `SET_EXP_PARAM/EXECUTE_EXP/RESET_EXP`；`SELECT_ANSWER`：`question_1_answer`；`SUBMIT_ATTEMPT(success/blocked)`；`PAGE_IDLE`。校验要求至少一次 `EXECUTE_EXP` + 选 Q5。 | `page09_experiment_question.json`；`submission-format.test.ts` 有 blocked->rescue 组合样例。 | 若学生默认参数直接实验，可无 `SET_EXP_PARAM`；若只缺实验不缺选项，当前 blocked 的 `missing_fields=[]`，不暴露“缺 EXECUTE_EXP”字段。visibility 未发。 | schema 支持；若要表达“缺实验”需要约定 metadata/precondition 字段或 P1 事件，而非 enum 扩展。 |
| 10 | `simulation_question_2` -> `page_10_experiment_question_2` | `D2_SIMULATION_QUESTION` | 同 Page09，但题目为 `question_2_answer`，选项 A/B，answer key `Q6_常温储存品种`。 | `page10_experiment_question.json` | 同 Page09：`SET_EXP_PARAM` 可缺；缺实验 blocked 可能无 `missing_fields`。visibility 未发。 | 同 Page09。 |
| 11 | `simulation_question_3` -> `page_11_experiment_question_3` | `D2_SIMULATION_QUESTION` | 同 Page09，但题目为 `question_3_answer`，选项 A/B/C，answer key `Q7_平缓温度`。 | `page11_experiment_question.json` | 同 Page09：`SET_EXP_PARAM` 可缺；缺实验 blocked 可能无 `missing_fields`。visibility 未发。 | 同 Page09。 |
| 12 | `solution_selection` -> `page_12_solution_selection` | `E1_CHART_PLAN_DECISION` | `START_PAGE`；`CHART_HOVER`：图表 hover >= 500ms；`SET_PLAN_PARAM`：品种/温度单元格；`ADD_ROW/DELETE_ROW`：方案行增删；`SELECT_BEST`：星标；`TEXT_FOCUS/CHANGE/BLUR`：`reason_text`；`CONTENT_ACTIVATE`：说明区；`SUBMIT_ATTEMPT(success/blocked)`；`PAGE_IDLE`。 | `page12_solution_selection.json`；`submission-format.test.ts` 有 blocked->rescue 组合样例。 | `DELETE_ROW`、`ADD_ROW` 只在用户增删时出现，普通完成路径可没有；fixture 的 page12 示例未覆盖 `DELETE_ROW`，且共享 fixture 事件较精简。`CONTENT_EXPOSE`、visibility 未发。 | schema 支持 E1 全部现有枚举；P1 可补 content/visibility 或更细 table metadata。 |
| 13 | `task_completion` -> `page_13_task_finish` | `A1_FLOW` | `START_PAGE`：进入完成页；`TASK_FINISH`：完成页 effect 首次触发，metadata `completion_source=task_completion_page`；`PAGE_IDLE` 理论上仍可条件出现。 | `page13_task_finish.json` | 不发 `SUBMIT_ATTEMPT` 是设计边界（结束页用 `TASK_FINISH`）；visibility 未发；立即完成路径通常无 idle。 | schema 支持 `TASK_FINISH` 和 visibility；可补完成页 visibility/idle 但研究价值需判断。 |

## 3. operationList 样例索引

已有 fixture 摘要（均在 `docs/子模块数据上报规范/engineering_contracts/acceptance_cases/`）：

- 正常/代表性完整作答：`page01_intro_flow.json` 到 `page13_task_finish.json` 覆盖 13 个标准页；Page09-11 含模拟实验 + 选择题；Page12 含图表 hover、表格参数、最佳方案、理由文本。
- 低操作/跳过：`page08_direct_skip.json` = `START_PAGE -> SUBMIT_ATTEMPT(success)`；这反映 banana golden reference 的“允许无实验直接下一页”现状。
- blocked 后补救：`page08_must_execute_exp.json` = `START_PAGE -> SUBMIT_ATTEMPT(blocked) -> SET_EXP_PARAM -> EXECUTE_EXP -> SUBMIT_ATTEMPT(success)`，但这是 v2.3 required_experiment_count 能力样例，不代表当前 banana Page08 已启用必做实验。当前 banana 运行时 blocked/rescue 更贴近 Page09/Page12 测试 fixture：先 `SUBMIT_ATTEMPT(blocked)`，补实验/作答/理由后再 `SUBMIT_ATTEMPT(success)`。

## 4. 当前 schema 是否支持新增 P1 事件

结论：支持“已登记枚举内”的 P1 增强；不支持任意新事件名。

当前 `src/shared/services/submission/trace/contracts/event_schema.v2.2.json` 和 `src/shared/services/submission/trace/types.ts` 已登记：

- 全局/生命周期：`PAGE_HIDDEN`、`PAGE_VISIBLE`、`PAGE_IDLE`、`TIMER_COMPLETE`。
- 内容/资料：`CONTENT_EXPOSE`、`CONTENT_ACTIVATE`、`CONTENT_VIEW`、`CHAT_SCROLL`、`CHAT_VIEWPORT_ENTER`、`CHAT_VIEWPORT_LEAVE`、`OPEN_MODAL`、`CLOSE_MODAL`。
- 文本/选择/实验/表格/图表：`TEXT_FOCUS`、`TEXT_CHANGE`、`TEXT_BLUR`、`CHECKBOX_TOGGLE`、`SELECT_ANSWER`、`SET_EXP_PARAM`、`EXECUTE_EXP`、`RESET_EXP`、`ADD_ROW`、`DELETE_ROW`、`SET_PLAN_PARAM`、`SELECT_BEST`、`CHART_HOVER`。

注意：validator 会校验事件枚举、`page_type`、`target_type`、registry IDs、关键字段和阈值，但不会逐页强制检查“必须出现 PAGE_IDLE/SET_EXP_PARAM/DELETE_ROW”。如果研究侧决定某些 P1 升为 P0，需要同步补页面级验收/测试，而不是只改 schema。

## 5. 建议给研究侧优先判断的问题

- `PAGE_HIDDEN/PAGE_VISIBLE` 是否视为研究必须：当前完全未采集，但 schema 已支持。
- `CONTENT_EXPOSE` 与 `CONTENT_ACTIVATE` 的区分是否必须：当前很多默认可见内容只在 `START_PAGE` 或 active hover/click 中体现。
- D1/D2 是否必须采 `SET_EXP_PARAM`：当前默认参数直接实验/直接跳过会缺该事件；是否可接受需要研究定。
- D2 “缺实验” blocked 是否需要机器可读原因：当前只缺实验时 `missing_fields=[]`，只靠 `validation_status=blocked` 不够明确。
- E1 的 `DELETE_ROW/ADD_ROW/CHART_HOVER` 是否作为必出现行为，还是只作为能力型事件：当前取决于学生是否触发。
