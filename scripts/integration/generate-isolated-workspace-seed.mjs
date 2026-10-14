#!/usr/bin/env node
/**
 * HCI-CP-11 隔离联调用工作区种子生成器（输出 SQL，不在本仓执行）。
 *
 * 为四模块各生成一个隔离测试批次（batchCode 前缀 CP11_ISO_）：
 * - te_flows / te_flow_steps：每模块一条 flow，step 0..N-1、submodule_id=<moduleId>、
 *   transition_page=<step+1>（与 C01 manifest 页码绑定 stepIndex 一致——工作区一个批次
 *   只绑一条 flow，四模块 stepIndex 均从 0 起，须各自独立批次/flow）；
 * - te_batch_flows：批次 → flow（is_active=1）；
 * - trace_ability_mapping_version（PUBLISHED/is_current=1）+ _ability + _page：
 *   工作区兼容身份与权威页集合（page_num 1..N）。
 *
 * 表结构由 backend sql/034、assessment_tables.sql 与 H2 汇总 schema（te_* 三表，
 * xspj 侧无独立 MySQL DDL）提供；评分三表建表后留空即可（loadScoringPoints 允许空）。
 * 本脚本只读模块页数，不连数据库。
 */
import { writeFile } from 'node:fs/promises';

const MODULES = [
  { moduleId: 'g8-banana-browning-experiment', pages: 14, tag: 'BANANA' },
  { moduleId: 'g7-honey-viscosity-experiment', pages: 14, tag: 'HONEY' },
  { moduleId: 'g7-experiment', pages: 13, tag: 'BUN' },
  { moduleId: 'g4-experiment', pages: 12, tag: 'G4' },
];

let sql = `-- HCI-CP-11 隔离联调种子（生成物；在隔离库执行，禁写共享库）\n-- 生成命令：node scripts/integration/generate-isolated-workspace-seed.mjs\nSET NAMES utf8mb4;\n\n`;

for (const mod of MODULES) {
  const batch = `CP11_ISO_${mod.tag}`;
  const flowId = `cp11-iso-${mod.tag.toLowerCase()}`;
  const flowVersion = '1.0';
  sql += `-- ===== ${mod.moduleId}（batch ${batch}）=====\n`;
  sql += `INSERT INTO te_flows (flow_id, name, url, version, status, definition, description, created_at, updated_at, created_by, published_by, published_at)\nVALUES ('${flowId}', 'CP11 isolated ${mod.moduleId}', '/assessment/cp11-${mod.tag.toLowerCase()}', '${flowVersion}', 'published',\n  JSON_OBJECT('purpose', 'cp11-isolated-import', 'pageNums', JSON_ARRAY(${Array.from(
    { length: mod.pages },
    (_, i) => i + 1
  ).join(', ')})),\n  'CP11 isolated test flow (non-production)', NOW(), NOW(), 'cp11-seed', 'cp11-seed', NOW())\nON DUPLICATE KEY UPDATE updated_at = NOW();\n`;
  for (let step = 0; step < mod.pages; step += 1) {
    sql += `INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)\nVALUES ('${flowId}', '${flowVersion}', ${step}, '${mod.moduleId}', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '${step + 1}', 1, NOW())\nON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);\n`;
  }
  sql += `INSERT INTO te_batch_flows (batch_code, flow_id, flow_version, bound_at, bound_by, is_active, expire_at, metadata, created_at, updated_at)\nVALUES ('${batch}', '${flowId}', '${flowVersion}', NOW(), 'cp11-seed', 1, NULL, JSON_OBJECT('purpose', 'cp11-isolated-import'), NOW(), NOW())\nON DUPLICATE KEY UPDATE flow_id = VALUES(flow_id), is_active = 1, updated_at = NOW();\n`;
  sql += `INSERT INTO trace_ability_mapping_version (batch_code, mapping_version, status, is_current, aggregation_strategy_version, remark, created_by, created_at, updated_by, updated_at, published_by, published_at)\nSELECT '${batch}', 'cp11-iso-v1', 'PUBLISHED', 1, 'cp11-isolated', 'CP11 isolated workspace seed', 'cp11-seed', NOW(), 'cp11-seed', NOW(), 'cp11-seed', NOW()\nWHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_version WHERE batch_code='${batch}' AND mapping_version='cp11-iso-v1');\n`;
  sql += `SET @cp11_mv = (SELECT mapping_version_id FROM trace_ability_mapping_version WHERE batch_code = '${batch}' AND mapping_version = 'cp11-iso-v1' ORDER BY mapping_version_id LIMIT 1);\n`;
  sql += `INSERT INTO trace_ability_mapping_ability (mapping_version_id, batch_code, ability_code, ability_name, enabled, ability_order, weight_metadata, remark, created_at, updated_at)\nSELECT @cp11_mv, '${batch}', 'inquiry_design', '探究方案设计能力', 1, 1, NULL, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_ability WHERE mapping_version_id=@cp11_mv AND ability_code='inquiry_design');\n`;
  for (let pageNum = 1; pageNum <= mod.pages; pageNum += 1) {
    sql += `INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)\nSELECT @cp11_mv, '${batch}', ${pageNum}, 'ACTIVE', 'inquiry_design', NULL, NULL, ${pageNum}, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=${pageNum});\n`;
  }
  // 评分三表最小行（compatibility resolver 要求 (batch, subject) 可读非空；
  // subject 沿用平台组合科目口径 SUBJ_ASSESSMENT_COMBINED）
  const subject = 'SUBJ_ASSESSMENT_COMBINED';
  for (let pageNum = 1; pageNum <= mod.pages; pageNum += 1) {
    sql += `INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)\nSELECT '${batch}', '${subject}', '综合测评', '${pageNum}(${pageNum})', '${pageNum}', ${pageNum}, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='${batch}' AND subject_id='${subject}' AND question_id='${pageNum}(${pageNum})');\n`;
  }
  sql += `INSERT INTO batch_dimension_definition (batch_code, subject_id, subject_name, dimension_code, dimension_name, secondary_dimension_code, secondary_dimension_name, weight, description, created_at, updated_at)\nSELECT '${batch}', '${subject}', '综合测评', 'inquiry_competence', '探究能力', NULL, NULL, 1.000, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM batch_dimension_definition WHERE batch_code='${batch}' AND subject_id='${subject}' AND dimension_code='inquiry_competence');\n`;
  // 每题维度映射（每页一个评分点）+ 权威事实夹具（Router 夹具分支：定义未声明
  // 的 C1 事实种类由夹具补位，定义声明优先——发布完整性门禁用）
  for (let pageNum = 1; pageNum <= mod.pages; pageNum += 1) {
    sql += `INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)\nSELECT '${batch}', '${subject}', '综合测评', '${pageNum}(${pageNum})', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='${batch}' AND question_id='${pageNum}(${pageNum})' AND dimension_code='inquiry_competence');\n`;
    sql += `INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)\nSELECT '${batch}', ${pageNum}, CONCAT('${mod.moduleId}', ' 第', ${pageNum}, '页（隔离夹具）'),\n  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),\n  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1\nWHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='${batch}' AND page_num=${pageNum})\nON DUPLICATE KEY UPDATE updated_at = NOW();\n`;
  }
  // 状态空间快照（D32 stateSpaceSnapshot：state_count>0 且 state_keys 非空）
  sql += `UPDATE trace_ability_mapping_page SET state_count = 2, state_keys_json = JSON_ARRAY('base', 'extended') WHERE batch_code = '${batch}' AND mapping_version_id = @cp11_mv;\n`;
  sql += '\n';
}

sql += `-- 关闭验证码（隔离联调用；登录走账密）\nUPDATE sys_config SET config_value = 'false' WHERE config_key = 'sys.account.captchaEnabled';\n`;

await writeFile(new URL('./isolated-workspace-seed.sql', import.meta.url), sql, 'utf8');
console.log(`[generate-isolated-workspace-seed] wrote isolated-workspace-seed.sql (${sql.length} bytes)`);
