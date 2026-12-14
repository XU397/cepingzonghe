# -*- coding: utf-8 -*-
"""导出两名真实学生的监测轨迹数据到 Excel（时间仅保留 HH:mm:ss）。"""
import json
import re
import sys

import pymysql
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

CONN = dict(
    host="117.72.14.166",
    port=13306,
    user="root",
    password="Ss158720250331#@!",
    database="appraisal",
    charset="utf8mb4",
    cursorclass=pymysql.cursors.DictCursor,
)

TIME_RE = re.compile(r"^\d{4}-\d{2}-\d{2}[ T](\d{2}:\d{2}:\d{2})")


def hhmmss(t):
    """'2025-06-20 13:59:17' -> '13:59:17'；无法解析则原样返回。"""
    if not t:
        return ""
    m = TIME_RE.match(str(t))
    return m.group(1) if m else str(t)


def fetch_marks(table, exam_no):
    sql = (
        f"SELECT id, page_num, insert_time, mark FROM {table} "
        f"WHERE exam_no = %s ORDER BY page_num, id"
    )
    with pymysql.connect(**CONN) as conn, conn.cursor() as cur:
        cur.execute(sql, (exam_no,))
        return cur.fetchall()


def export(table, batch_code, batch_name, exam_no, school, out_path, with_page_id):
    rows = fetch_marks(table, exam_no)
    wb = Workbook()

    # ---- 明细表 ----
    ws = wb.active
    ws.title = "轨迹明细"
    headers = ["页码", "页面", "序号", "目标元素", "事件类型", "事件值", "时间(时:分:秒)"]
    if with_page_id:
        headers.insert(3, "页面ID")
    ws.append(headers)
    hfill = PatternFill("solid", fgColor="DDEBF7")
    for c in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=c)
        cell.font = Font(bold=True)
        cell.fill = hfill
        cell.alignment = Alignment(horizontal="center", vertical="center")

    total_events, bad_json = 0, 0
    answer_fill = PatternFill("solid", fgColor="FFF2CC")  # ANSWER 行高亮
    for r in rows:
        try:
            mark = json.loads(r["mark"])
        except (json.JSONDecodeError, TypeError):
            bad_json += 1
            continue
        page_number = mark.get("pageNumber", "")
        page_desc = mark.get("pageDesc", "")
        for op in mark.get("operationList") or []:
            row = [page_number, page_desc, op.get("code", "")]
            if with_page_id:
                row.append(op.get("pageId", ""))
            row += [
                op.get("targetElement", ""),
                op.get("eventType", ""),
                "" if op.get("value") is None else str(op.get("value")),
                hhmmss(op.get("time")),
            ]
            ws.append(row)
            total_events += 1
        # 每页事件结束后，追加该页答案行（eventType=ANSWER，高亮标识）
        for item in mark.get("answerList") or []:
            row = [page_number, page_desc, item.get("code", "")]
            if with_page_id:
                row.append("")
            row += [
                item.get("targetElement", ""),
                "ANSWER",
                "" if item.get("value") is None else str(item.get("value")),
                hhmmss(mark.get("endTime")),
            ]
            ws.append(row)
            for c in range(1, len(headers) + 1):
                ws.cell(row=ws.max_row, column=c).fill = answer_fill

    widths = [8, 16, 6, 26, 24, 16, 40, 14]
    for i, w in enumerate(widths[: len(headers)], start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"

    # ---- 作答数据表（answerList：每一页的答案）----
    ans = wb.create_sheet("作答数据")
    ans_headers = ["页码", "页面", "序号", "作答对象(targetElement)", "答案内容(value)"]
    ans.append(ans_headers)
    for c in range(1, len(ans_headers) + 1):
        cell = ans.cell(row=1, column=c)
        cell.font = Font(bold=True)
        cell.fill = hfill
        cell.alignment = Alignment(horizontal="center", vertical="center")

    total_answers = 0
    for r in rows:
        try:
            mark = json.loads(r["mark"])
        except (json.JSONDecodeError, TypeError):
            continue
        page_number = mark.get("pageNumber", "")
        page_desc = mark.get("pageDesc", "")
        for item in mark.get("answerList") or []:
            ans.append([
                page_number,
                page_desc,
                item.get("code", ""),
                item.get("targetElement", ""),
                "" if item.get("value") is None else str(item.get("value")),
            ])
            total_answers += 1

    for i, w in enumerate([8, 16, 6, 36, 60], start=1):
        ans.column_dimensions[get_column_letter(i)].width = w
    ans.freeze_panes = "A2"

    # ---- 说明表 ----
    info = wb.create_sheet("说明")
    info.append(["项目", "内容"])
    info["A1"].font = Font(bold=True)
    info["B1"].font = Font(bold=True)
    meta = [
        ("批次名称", batch_name),
        ("批次代码(batchCode)", batch_code),
        ("数据表", table),
        ("学生考号(examNo)", exam_no),
        ("学校", school or "(未记录)"),
        ("记录页数", len(rows)),
        ("轨迹事件总数", total_events),
        ("答案条目总数", total_answers),
        ("时间格式说明", "按要求仅保留 时:分:秒，不含年月日"),
        ("ANSWER 行说明", "轨迹明细中 eventType=ANSWER 的高亮行是本页最终答案（来自 answerList），"
                         "紧接在本页所有操作事件之后；其时间为该页提交时间(endTime)，答案见「事件值」列"),
        ("导出时间", __import__("datetime").datetime.now().strftime("%Y-%m-%d %H:%M:%S")),
    ]
    for k, v in meta:
        info.append([k, v])
    info.column_dimensions["A"].width = 22
    info.column_dimensions["B"].width = 46

    wb.save(out_path)
    print(f"[OK] {out_path} pages={len(rows)} events={total_events} answers={total_answers} bad_json={bad_json}")


if __name__ == "__main__":
    export(
        table="te_250611_hc_mark",
        batch_code="250611",
        batch_name="2025年-四年级（小学4年级子模块）",
        exam_no="616016030103",
        school="",
        out_path=r"D:\myproject\cp\temp\track-export\小学四年级_批次250611_学生616016030103_轨迹数据.xlsx",
        with_page_id=False,
    )
    export(
        table="te_251124_hc_mark",
        batch_code="251124",
        batch_name="新都区七年级追踪测评·蜂蜜（初中7年级）",
        exam_no="223160210008",
        school="立信",
        out_path=r"D:\myproject\cp\temp\track-export\初中七年级蜂蜜追踪_批次251124_学生223160210008_轨迹数据.xlsx",
        with_page_id=True,
    )
