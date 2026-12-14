# -*- coding: utf-8 -*-
"""模拟一名正常4年级学生在 g4-campus-experiment（校园寻踪合作任务）的完整轨迹。

依据模块真实实现（mapping.ts / pageConfig.ts / usePageSubmission.js / 各场景 onOperation）：
- 14 页 pageNumber 1.01~1.14，pageDesc 带 [flowId/submoduleId/stepIndex] 前缀；
- 生命周期闭环 page_enter → flow_context → 场景事件 → next_click → page_exit；
- code 页内 1..N 递增；场景事件 targetElement 带 P<pageNumber>_ 前缀（page/flow_context 保留字除外）；
- answerList 按 formatAnswer 规则格式化（单选 "B. 文本"、分类 "1. 文本"、判断 "路线1: 不符合"…）。
学生画像：正常认真型——通读对白与资料、合作优先、少量犹豫与修正，总用时约27.5分钟（限时30分钟）。
"""
import json
from datetime import datetime, timedelta

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

FLOW = {"flowId": "g4-campus-flow-001", "submoduleId": "g4-campus-experiment", "stepIndex": 0, "moduleName": None}

PAGES = [
    ("cover", 1, "任务封面"),
    ("scene-01", 2, "场景1：校门口三人会合"),
    ("scene-02", 3, "场景2：两张资料卡"),
    ("scene-03", 4, "场景3：一起整理资料"),
    ("scene-04", 5, "场景4：大家的理解不一样"),
    ("scene-05", 6, "场景5：对照地图回应小明"),
    ("scene-06", 7, "场景6：推理信件的位置"),
    ("scene-07", 8, "场景7：比较寻信路线"),
    ("scene-08", 9, "场景8：一起商量路线"),
    ("scene-09", 10, "场景9：提前想好怎么办"),
    ("scene-10", 11, "场景10：面对新的路线建议"),
    ("scene-11", 12, "场景11：审核路线备忘录"),
    ("scene-12", 13, "场景12：出发前分好工"),
    ("scene-14-ending", 14, "尾声：时光里的来信"),
]

Q_TEXT = {
    "Q1": "问题1：选择队长接下来要怎么做",
    "Q2": "问题2：看到队友的资料后，你会怎么说？",
    "Q3a": "问题3a：归入“信件线索”的信息卡",
    "Q3b": "问题3b：归入“路线规划”的信息卡",
    "Q4": "问题4：小明和小丽的理解不一样，你觉得该怎么办？",
    "Q5": "问题5：你会怎么跟小明说，让他明白自己的理解可能不对？",
    "Q6a": "问题6a：你认为信件最可能在哪？",
    "Q6b": "问题6b：请写出你认为信件在该位置的理由。",
    "Q7a": "问题7a：五条寻信路线的规则符合性判断",
    "Q7b": "问题7b：你认为哪条路线最好？",
    "Q7c": "问题7c：说说你选择该路线的理由。",
    "Q8": "问题8：小明想走路线2拿水，小丽想走路线3看展览。你会怎么说？",
    "Q9": "问题9：如果当天食堂人太多挤不进去打卡，你会如何回应小丽？",
    "Q10": "问题10：小明想改走路线1，你怎么说？",
    "Q11": "问题11：小丽的路线2备忘录中，哪些说法是错误的？（可多选）",
    "Q12": "问题12：请将三项任务分配给最适合的队员。",
}

# 每页场景事件（裸 targetElement, eventType, value）与停留秒数；依次落时间戳
SCENE_EVENTS = {
    "cover": [],
    "scene-01": [("scene1_captain_action", "radio_select", "ask_and_pool_materials")],
    "scene-02": [
        ("scene2_dialogue_next", "dialogue_play", "opening_ask_and_pool_materials"),
        ("scene2_dialogue_next", "dialogue_play", "opening_read_both"),
        ("scene2_material_xiaoming_materials", "view_material", "xiaoming_materials"),
        ("scene2_material_xiaoli_materials", "view_material", "xiaoli_materials"),
        ("scene2_team_response", "radio_select", "organize_information"),
    ],
    # 场景3：8张卡分类，time_and_speed 先放错后纠正（正常学生会检查修正）
    "scene-03": [
        ("scene3_card_exclude_sports", "task_drop", "letter_clues"),
        ("scene3_card_start_gate", "task_drop", "route_planning"),
        ("scene3_card_exclude_classrooms", "task_drop", "letter_clues"),
        ("scene3_card_time_and_speed", "task_drop", "letter_clues"),
        ("scene3_card_time_and_speed", "task_drop", "route_planning"),
        ("scene3_card_teaching_checkin", "task_drop", "route_planning"),
        ("scene3_card_direct_from_cafeteria", "task_drop", "letter_clues"),
        ("scene3_card_minimum_checkpoints", "task_drop", "route_planning"),
        ("scene3_card_team_consent", "task_drop", "route_planning"),
    ],
    "scene-04": [("scene4_understanding_choice", "radio_select", "check_map_together")],
    # 文本输入按输入法分片产生 input_change（值=当前累计文本）
    "scene-05": [("scene5_reply_xiaoming", "input_change", chunk) for chunk in [
        "小明", "小明，", "小明，我们看地图", "小明，我们看地图核对",
        "小明，我们看地图核对，从食堂不拐弯直接能到的只有图书馆", "小明，我们看地图核对，从食堂不拐弯直接能到的只有图书馆，我们去图书馆找吧",
    ]],
    "scene-06": [
        ("scene6_inferred_place", "radio_select", "library"),
        ("scene6_inferred_reason", "input_change", "信不在操场体育馆"),
        ("scene6_inferred_reason", "input_change", "信不在操场体育馆，也不在上课的地方"),
        ("scene6_inferred_reason", "input_change", "信不在操场体育馆，也不在上课的地方，食堂直接能到的是图书馆"),
    ],
    # 路线判断：route3 先判错再纠正
    "scene-07": [
        ("scene7_judge_route1", "radio_select", "unfit"),
        ("scene7_judge_route2", "radio_select", "fit"),
        ("scene7_judge_route3", "radio_select", "unfit"),
        ("scene7_judge_route3", "radio_select", "fit"),
        ("scene7_judge_route4", "radio_select", "unfit"),
        ("scene7_judge_route5", "radio_select", "unfit"),
        ("scene7_best_route", "radio_select", "route2"),
        ("scene7_best_route_reason", "input_change", "路线2经过教学楼签到"),
        ("scene7_best_route_reason", "input_change", "路线2经过教学楼签到，还有食堂和图书馆两个打卡点"),
        ("scene7_best_route_reason", "input_change", "路线2经过教学楼签到，还有食堂和图书馆两个打卡点，符合规则，时间也没有超"),
    ],
    "scene-08": [("scene8_discussion_reply", "input_change", chunk) for chunk in [
        "先陪小明去食堂拿水", "先陪小明去食堂拿水，出来的时候顺路看展览",
        "先陪小明去食堂拿水，出来的时候顺路看展览，这样两个人的想法都能照顾到",
    ]],
    "scene-09": [("scene9_contingency_choice", "radio_select", "option3")],
    "scene-10": [("scene10_route1_proposal_reply", "radio_select", "option4")],
    # 场景11：勾选 A、C（真实错误项），option4 犹豫勾选后取消
    "scene-11": [
        ("scene11_option_option1", "checkbox_check", "option1"),
        ("scene11_option_option3", "checkbox_check", "option3"),
        ("scene11_option_option4", "checkbox_check", "option4"),
        ("scene11_option_option4", "checkbox_uncheck", "option4"),
    ],
    # 场景12：task_b 先连错小明再改小丽
    "scene-12": [
        ("scene12_task_task_a", "task_drop", "xiaoming"),
        ("scene12_task_task_b", "task_drop", "xiaoming"),
        ("scene12_task_task_b", "task_drop", "xiaoli"),
        ("scene12_task_task_c", "task_drop", "captain"),
    ],
    "scene-14-ending": [],
}

DURATIONS = {  # 每页停留秒数（合计1650s≈27.5min，限时1800s）
    "cover": 30, "scene-01": 150, "scene-02": 180, "scene-03": 180, "scene-04": 60,
    "scene-05": 120, "scene-06": 150, "scene-07": 240, "scene-08": 90, "scene-09": 60,
    "scene-10": 60, "scene-11": 120, "scene-12": 90, "scene-14-ending": 120,
}

ANSWERS = {  # pageId -> [(questionId, 格式化后的答案value)]
    "scene-01": [("Q1", "B. 先询问小明和小丽手里的资料，汇总后再决定")],
    "scene-02": [("Q2", "B. 信息有点乱，咱们先把信息分分类。")],
    "scene-03": [
        ("Q3a", "1. 信件不在操场和体育馆, 3. 信件不在上课的地方, 6. 信件所在地从食堂能直接到达"),
        ("Q3b", "2. 从校门口出发寻找信件, 4. 寻信限时30分（步行50米/分钟）, 5. 寻信时需经教学楼签到, 7. 寻信路线至少经过2个打卡点, 8. 寻信路线须经所有队员同意才能提交"),
    ],
    "scene-04": [("Q4", "C. 打开地图对照一下，看路是怎么画的。")],
    "scene-05": [("Q5", "小明，我们看地图核对，从食堂不拐弯直接能到的只有图书馆，我们去图书馆找吧")],
    "scene-06": [("Q6a", "B. 图书馆"), ("Q6b", "信不在操场体育馆，也不在上课的地方，食堂直接能到的是图书馆")],
    "scene-07": [
        ("Q7a", "路线1: 不符合, 路线2: 符合, 路线3: 符合, 路线4: 不符合, 路线5: 不符合"),
        ("Q7b", "B. 路线2"),
        ("Q7c", "路线2经过教学楼签到，还有食堂和图书馆两个打卡点，符合规则，时间也没有超"),
    ],
    "scene-08": [("Q8", "先陪小明去食堂拿水，出来的时候顺路看展览，这样两个人的想法都能照顾到")],
    "scene-09": [("Q9", "C. 建议提前定好备选方案：路线2走不通就走路线3。")],
    "scene-10": [("Q10", "D. 不行，路线1违规，路线2虽然远，但合规没超时。")],
    "scene-11": [("Q11", "A. 路线2经过了3个打卡点（教学楼、食堂、图书馆）。, C. 时间还剩余8.8分钟，我们可以去操场玩一圈再去食堂。")],
    "scene-12": [("Q12", "任务A: 小明, 任务B: 小丽, 任务C: 你·队长")],
}


def spread(count, start, seconds):
    """在 seconds 内生成 count 个递增时间戳（含首尾）。"""
    if count <= 1:
        return [start]
    step = max(1, seconds // (count - 1))
    return [start + timedelta(seconds=step * i) for i in range(count)]


def build_marks(start: datetime):
    marks = []
    clock = start
    for page_id, sub_num, desc in PAGES:
        page_number = f"1.{sub_num:02d}"
        prefix = f"P{page_number}_"
        full_desc = f"[{FLOW['flowId']}/{FLOW['submoduleId']}/{FLOW['stepIndex']}] {desc}"
        duration = DURATIONS[page_id]
        page_end = clock + timedelta(seconds=duration)
        events = SCENE_EVENTS[page_id]
        # 场景事件在 (clock+5s, page_end-5s) 内均匀铺开，保证严格早于 next_click/page_exit
        stamps = spread(len(events), clock + timedelta(seconds=5), max(1, duration - 10)) if events else []

        ops = [
            {"targetElement": "page", "eventType": "page_enter", "value": full_desc, "time": clock, "reserved": True},
            {"targetElement": "flow_context", "eventType": "flow_context", "value": {**FLOW, "pageId": page_id}, "time": clock + timedelta(seconds=1), "reserved": True},
        ]
        for (target, etype, value), ts in zip(events, stamps):
            ops.append({"targetElement": f"{prefix}{target}", "eventType": etype, "value": value, "time": ts})
        ops.append({"targetElement": f"{prefix}next_button", "eventType": "next_click", "value": "下一页", "time": page_end - timedelta(seconds=1)})
        ops.append({"targetElement": "page", "eventType": "page_exit", "value": "navigate_next", "time": page_end, "reserved": True})

        operation_list = []
        for i, op in enumerate(ops, start=1):
            entry = {"code": i, "targetElement": op["targetElement"], "eventType": op["eventType"]}
            if op["value"] is not None:
                entry["value"] = op["value"]
            entry["time"] = op["time"].strftime("%Y-%m-%d %H:%M:%S")
            entry["pageId"] = page_id
            operation_list.append(entry)

        answer_list = []
        for i, (qid, value) in enumerate(ANSWERS.get(page_id, []), start=1):
            answer_list.append({"code": i, "targetElement": f"{prefix}{Q_TEXT[qid]}", "value": value})

        marks.append({
            "pageNumber": page_number,
            "pageDesc": full_desc,
            "operationList": operation_list,
            "answerList": answer_list,
            "beginTime": clock.strftime("%Y-%m-%d %H:%M:%S"),
            "endTime": page_end.strftime("%Y-%m-%d %H:%M:%S"),
            "imgList": [],
        })
        clock = page_end
    return marks


def fmt_time(t):
    return t.split(" ", 1)[1] if " " in t else t


def write_excel(marks, out_path):
    wb = Workbook()
    ws = wb.active
    ws.title = "轨迹明细"
    headers = ["页码", "页面", "序号", "目标元素", "事件类型", "事件值", "时间(时:分:秒)"]
    ws.append(headers)
    hfill = PatternFill("solid", fgColor="DDEBF7")
    for c in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=c)
        cell.font = Font(bold=True)
        cell.fill = hfill
        cell.alignment = Alignment(horizontal="center", vertical="center")
    afill = PatternFill("solid", fgColor="FFF2CC")

    total_events = total_answers = 0
    for mark in marks:
        short_desc = mark["pageDesc"].split("] ", 1)[1]
        for op in mark["operationList"]:
            value = op.get("value")
            if isinstance(value, dict):
                value = json.dumps(value, ensure_ascii=False)
            ws.append([mark["pageNumber"], short_desc, op["code"], op["targetElement"], op["eventType"],
                       "" if value is None else str(value), fmt_time(op["time"])])
            total_events += 1
        for ans in mark["answerList"]:
            ws.append([mark["pageNumber"], short_desc, ans["code"], ans["targetElement"], "ANSWER", ans["value"], fmt_time(mark["endTime"])])
            for c in range(1, len(headers) + 1):
                ws.cell(row=ws.max_row, column=c).fill = afill
            total_answers += 1
    for i, w in enumerate([8, 22, 6, 34, 18, 56, 14], start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"

    ans = wb.create_sheet("作答数据")
    ans.append(["页码", "页面", "序号", "作答对象(targetElement)", "答案内容(value)"])
    for c in range(1, 6):
        cell = ans.cell(row=1, column=c)
        cell.font = Font(bold=True)
        cell.fill = hfill
    for mark in marks:
        short_desc = mark["pageDesc"].split("] ", 1)[1]
        for a in mark["answerList"]:
            ans.append([mark["pageNumber"], short_desc, a["code"], a["targetElement"], a["value"]])
    for i, w in enumerate([8, 22, 6, 44, 64], start=1):
        ans.column_dimensions[get_column_letter(i)].width = w
    ans.freeze_panes = "A2"

    info = wb.create_sheet("说明")
    info.append(["项目", "内容"])
    info["A1"].font = Font(bold=True); info["B1"].font = Font(bold=True)
    total_seconds = sum(DURATIONS.values())
    meta = [
        ("数据性质", "模拟数据（非真实学生），用于 g4-campus-experiment 校园寻踪合作任务演示/联调"),
        ("子模块", "g4-campus-experiment（四年级·校园寻踪合作任务，14 个逻辑页）"),
        ("Flow 上下文", "flowId=g4-campus-flow-001, submoduleId=g4-campus-experiment, stepIndex=0"),
        ("模拟考号", "SIM-G4-DEMO-0001（模拟）"),
        ("学生画像", "正常认真型4年级学生：通读对白与资料、合作优先、少量修正（场景3/7/12各1处、场景11犹豫取消）"),
        ("模拟会话", f"{marks[0]['beginTime']} ~ {marks[-1]['endTime']}（共{total_seconds}s≈{total_seconds/60:.1f}分钟，限时1800s内）"),
        ("记录页数", len(marks)),
        ("轨迹事件总数", total_events),
        ("答案条目总数", total_answers),
        ("时间格式说明", "按要求仅保留 时:分:秒，不含年月日（JSON 原件保留完整日期时间）"),
        ("契约说明", "pageNumber 1.01~1.14；每页 page_enter → flow_context → 场景事件 → next_click → page_exit；code 页内递增；事件遵循 01轨迹上报规范 与 submission-spec"),
        ("生成时间", datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
    ]
    for k, v in meta:
        info.append([k, v])
    info.column_dimensions["A"].width = 18
    info.column_dimensions["B"].width = 90

    wb.save(out_path)
    return total_events, total_answers


if __name__ == "__main__":
    marks = build_marks(datetime(2026, 11, 18, 9, 35, 0))
    json_path = r"D:\myproject\cp\temp\track-export\g4-campus-sim-marks.json"
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(marks, f, ensure_ascii=False, indent=2)
    events, answers = write_excel(marks, r"D:\myproject\cp\temp\track-export\小学四年级校园寻踪合作任务_模拟学生_轨迹数据.xlsx")
    print(f"[OK] 14 pages, events={events}, answers={answers}")
    print(f"JSON: {json_path}")
