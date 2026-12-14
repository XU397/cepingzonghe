import { readFileSync } from 'node:fs';
const { validateMarkObject } = await import('file:///D:/myproject/cp/src/shared/services/submission/validateMarkObject.js');
const marks = JSON.parse(readFileSync('D:/myproject/cp/temp/track-export/g4-campus-sim-marks.json', 'utf8'));
let fail = 0;
for (const mark of marks) {
  try { validateMarkObject(mark); }
  catch (e) { fail++; console.log('FAIL', mark.pageNumber, e.message); }
}
console.log(`validated ${marks.length} marks, failures=${fail}`);
// 额外契约检查：生命周期闭环 / P前缀 / flow_context结构
for (const mark of marks) {
  const ts = mark.operationList.map(o => o.eventType);
  const ok = ts[0] === 'page_enter' && ts[1] === 'flow_context' && ts.includes('next_click') && ts[ts.length-1] === 'page_exit';
  const prefix = `P${mark.pageNumber}_`;
  const prefixOk = mark.operationList.every(o => ['page','flow_context','page_submission'].includes(o.targetElement) || o.targetElement.startsWith(prefix));
  const fcRaw = mark.operationList.find(o => o.eventType === "flow_context").value;
  const fc = typeof fcRaw === "string" ? JSON.parse(fcRaw) : fcRaw;
  const ansOk = mark.answerList.every(a => a.targetElement.startsWith(prefix));
  if (!ok || !prefixOk || !ansOk || fc.flowId !== 'g4-campus-flow-001' || fc.submoduleId !== 'g4-campus-experiment') {
    console.log('CONTRACT FAIL', mark.pageNumber, { ok, prefixOk, ansOk });
  }
}
console.log('contract check done');
