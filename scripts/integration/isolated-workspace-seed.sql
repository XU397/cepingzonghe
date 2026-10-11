-- HCI-CP-11 隔离联调种子（生成物；在隔离库执行，禁写共享库）
-- 生成命令：node scripts/integration/generate-isolated-workspace-seed.mjs
SET NAMES utf8mb4;

-- ===== g8-banana-browning-experiment（batch CP11_ISO_BANANA）=====
INSERT INTO te_flows (flow_id, name, url, version, status, definition, description, created_at, updated_at, created_by, published_by, published_at)
VALUES ('cp11-iso-banana', 'CP11 isolated g8-banana-browning-experiment', '/assessment/cp11-banana', '1.0', 'published',
  JSON_OBJECT('purpose', 'cp11-isolated-import', 'pageNums', JSON_ARRAY(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14)),
  'CP11 isolated test flow (non-production)', NOW(), NOW(), 'cp11-seed', 'cp11-seed', NOW())
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 0, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '1', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 1, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '2', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 2, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '3', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 3, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '4', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 4, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '5', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 5, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '6', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 6, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '7', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 7, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '8', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 8, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '9', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 9, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '10', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 10, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '11', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 11, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '12', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 12, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '13', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-banana', '1.0', 13, 'g8-banana-browning-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '14', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_batch_flows (batch_code, flow_id, flow_version, bound_at, bound_by, is_active, expire_at, metadata, created_at, updated_at)
VALUES ('CP11_ISO_BANANA', 'cp11-iso-banana', '1.0', NOW(), 'cp11-seed', 1, NULL, JSON_OBJECT('purpose', 'cp11-isolated-import'), NOW(), NOW())
ON DUPLICATE KEY UPDATE flow_id = VALUES(flow_id), is_active = 1, updated_at = NOW();
INSERT INTO trace_ability_mapping_version (batch_code, mapping_version, status, is_current, aggregation_strategy_version, remark, created_by, created_at, updated_by, updated_at, published_by, published_at)
SELECT 'CP11_ISO_BANANA', 'cp11-iso-v1', 'PUBLISHED', 1, 'cp11-isolated', 'CP11 isolated workspace seed', 'cp11-seed', NOW(), 'cp11-seed', NOW(), 'cp11-seed', NOW()
WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_version WHERE batch_code='CP11_ISO_BANANA' AND mapping_version='cp11-iso-v1');
SET @cp11_mv = (SELECT mapping_version_id FROM trace_ability_mapping_version WHERE batch_code = 'CP11_ISO_BANANA' AND mapping_version = 'cp11-iso-v1' ORDER BY mapping_version_id LIMIT 1);
INSERT INTO trace_ability_mapping_ability (mapping_version_id, batch_code, ability_code, ability_name, enabled, ability_order, weight_metadata, remark, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 'inquiry_design', '探究方案设计能力', 1, 1, NULL, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_ability WHERE mapping_version_id=@cp11_mv AND ability_code='inquiry_design');
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 1, 'ACTIVE', 'inquiry_design', NULL, NULL, 1, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=1);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 2, 'ACTIVE', 'inquiry_design', NULL, NULL, 2, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=2);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 3, 'ACTIVE', 'inquiry_design', NULL, NULL, 3, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=3);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 4, 'ACTIVE', 'inquiry_design', NULL, NULL, 4, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=4);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 5, 'ACTIVE', 'inquiry_design', NULL, NULL, 5, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=5);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 6, 'ACTIVE', 'inquiry_design', NULL, NULL, 6, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=6);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 7, 'ACTIVE', 'inquiry_design', NULL, NULL, 7, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=7);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 8, 'ACTIVE', 'inquiry_design', NULL, NULL, 8, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=8);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 9, 'ACTIVE', 'inquiry_design', NULL, NULL, 9, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=9);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 10, 'ACTIVE', 'inquiry_design', NULL, NULL, 10, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=10);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 11, 'ACTIVE', 'inquiry_design', NULL, NULL, 11, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=11);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 12, 'ACTIVE', 'inquiry_design', NULL, NULL, 12, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=12);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 13, 'ACTIVE', 'inquiry_design', NULL, NULL, 13, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=13);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BANANA', 14, 'ACTIVE', 'inquiry_design', NULL, NULL, 14, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=14);
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', '1', 1, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='1(1)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', '2', 2, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='2(2)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', '3', 3, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='3(3)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', '4', 4, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='4(4)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', '5', 5, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='5(5)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', '6', 6, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='6(6)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', '7', 7, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='7(7)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', '8', 8, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='8(8)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', '9', 9, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='9(9)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', '10', 10, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='10(10)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', '11', 11, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='11(11)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', '12', 12, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='12(12)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '13(13)', '13', 13, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='13(13)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '14(14)', '14', 14, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='14(14)');
INSERT INTO batch_dimension_definition (batch_code, subject_id, subject_name, dimension_code, dimension_name, secondary_dimension_code, secondary_dimension_name, weight, description, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', 'inquiry_competence', '探究能力', NULL, NULL, 1.000, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM batch_dimension_definition WHERE batch_code='CP11_ISO_BANANA' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND dimension_code='inquiry_competence');
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='1(1)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 1, CONCAT('g8-banana-browning-experiment', ' 第', 1, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=1)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='2(2)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 2, CONCAT('g8-banana-browning-experiment', ' 第', 2, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=2)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='3(3)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 3, CONCAT('g8-banana-browning-experiment', ' 第', 3, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=3)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='4(4)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 4, CONCAT('g8-banana-browning-experiment', ' 第', 4, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=4)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='5(5)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 5, CONCAT('g8-banana-browning-experiment', ' 第', 5, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=5)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='6(6)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 6, CONCAT('g8-banana-browning-experiment', ' 第', 6, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=6)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='7(7)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 7, CONCAT('g8-banana-browning-experiment', ' 第', 7, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=7)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='8(8)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 8, CONCAT('g8-banana-browning-experiment', ' 第', 8, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=8)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='9(9)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 9, CONCAT('g8-banana-browning-experiment', ' 第', 9, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=9)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='10(10)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 10, CONCAT('g8-banana-browning-experiment', ' 第', 10, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=10)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='11(11)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 11, CONCAT('g8-banana-browning-experiment', ' 第', 11, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=11)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='12(12)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 12, CONCAT('g8-banana-browning-experiment', ' 第', 12, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=12)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '13(13)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='13(13)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 13, CONCAT('g8-banana-browning-experiment', ' 第', 13, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=13)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BANANA', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '14(14)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BANANA' AND question_id='14(14)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BANANA', 14, CONCAT('g8-banana-browning-experiment', ' 第', 14, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BANANA' AND page_num=14)
ON DUPLICATE KEY UPDATE updated_at = NOW();
UPDATE trace_ability_mapping_page SET state_count = 2, state_keys_json = JSON_ARRAY('base', 'extended') WHERE batch_code = 'CP11_ISO_BANANA' AND mapping_version_id = @cp11_mv;

-- ===== g7-honey-viscosity-experiment（batch CP11_ISO_HONEY）=====
INSERT INTO te_flows (flow_id, name, url, version, status, definition, description, created_at, updated_at, created_by, published_by, published_at)
VALUES ('cp11-iso-honey', 'CP11 isolated g7-honey-viscosity-experiment', '/assessment/cp11-honey', '1.0', 'published',
  JSON_OBJECT('purpose', 'cp11-isolated-import', 'pageNums', JSON_ARRAY(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14)),
  'CP11 isolated test flow (non-production)', NOW(), NOW(), 'cp11-seed', 'cp11-seed', NOW())
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 0, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '1', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 1, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '2', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 2, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '3', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 3, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '4', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 4, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '5', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 5, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '6', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 6, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '7', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 7, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '8', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 8, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '9', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 9, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '10', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 10, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '11', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 11, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '12', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 12, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '13', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-honey', '1.0', 13, 'g7-honey-viscosity-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '14', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_batch_flows (batch_code, flow_id, flow_version, bound_at, bound_by, is_active, expire_at, metadata, created_at, updated_at)
VALUES ('CP11_ISO_HONEY', 'cp11-iso-honey', '1.0', NOW(), 'cp11-seed', 1, NULL, JSON_OBJECT('purpose', 'cp11-isolated-import'), NOW(), NOW())
ON DUPLICATE KEY UPDATE flow_id = VALUES(flow_id), is_active = 1, updated_at = NOW();
INSERT INTO trace_ability_mapping_version (batch_code, mapping_version, status, is_current, aggregation_strategy_version, remark, created_by, created_at, updated_by, updated_at, published_by, published_at)
SELECT 'CP11_ISO_HONEY', 'cp11-iso-v1', 'PUBLISHED', 1, 'cp11-isolated', 'CP11 isolated workspace seed', 'cp11-seed', NOW(), 'cp11-seed', NOW(), 'cp11-seed', NOW()
WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_version WHERE batch_code='CP11_ISO_HONEY' AND mapping_version='cp11-iso-v1');
SET @cp11_mv = (SELECT mapping_version_id FROM trace_ability_mapping_version WHERE batch_code = 'CP11_ISO_HONEY' AND mapping_version = 'cp11-iso-v1' ORDER BY mapping_version_id LIMIT 1);
INSERT INTO trace_ability_mapping_ability (mapping_version_id, batch_code, ability_code, ability_name, enabled, ability_order, weight_metadata, remark, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 'inquiry_design', '探究方案设计能力', 1, 1, NULL, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_ability WHERE mapping_version_id=@cp11_mv AND ability_code='inquiry_design');
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 1, 'ACTIVE', 'inquiry_design', NULL, NULL, 1, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=1);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 2, 'ACTIVE', 'inquiry_design', NULL, NULL, 2, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=2);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 3, 'ACTIVE', 'inquiry_design', NULL, NULL, 3, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=3);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 4, 'ACTIVE', 'inquiry_design', NULL, NULL, 4, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=4);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 5, 'ACTIVE', 'inquiry_design', NULL, NULL, 5, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=5);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 6, 'ACTIVE', 'inquiry_design', NULL, NULL, 6, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=6);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 7, 'ACTIVE', 'inquiry_design', NULL, NULL, 7, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=7);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 8, 'ACTIVE', 'inquiry_design', NULL, NULL, 8, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=8);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 9, 'ACTIVE', 'inquiry_design', NULL, NULL, 9, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=9);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 10, 'ACTIVE', 'inquiry_design', NULL, NULL, 10, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=10);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 11, 'ACTIVE', 'inquiry_design', NULL, NULL, 11, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=11);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 12, 'ACTIVE', 'inquiry_design', NULL, NULL, 12, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=12);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 13, 'ACTIVE', 'inquiry_design', NULL, NULL, 13, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=13);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_HONEY', 14, 'ACTIVE', 'inquiry_design', NULL, NULL, 14, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=14);
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', '1', 1, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='1(1)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', '2', 2, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='2(2)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', '3', 3, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='3(3)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', '4', 4, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='4(4)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', '5', 5, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='5(5)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', '6', 6, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='6(6)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', '7', 7, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='7(7)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', '8', 8, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='8(8)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', '9', 9, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='9(9)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', '10', 10, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='10(10)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', '11', 11, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='11(11)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', '12', 12, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='12(12)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '13(13)', '13', 13, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='13(13)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '14(14)', '14', 14, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='14(14)');
INSERT INTO batch_dimension_definition (batch_code, subject_id, subject_name, dimension_code, dimension_name, secondary_dimension_code, secondary_dimension_name, weight, description, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', 'inquiry_competence', '探究能力', NULL, NULL, 1.000, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM batch_dimension_definition WHERE batch_code='CP11_ISO_HONEY' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND dimension_code='inquiry_competence');
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='1(1)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 1, CONCAT('g7-honey-viscosity-experiment', ' 第', 1, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=1)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='2(2)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 2, CONCAT('g7-honey-viscosity-experiment', ' 第', 2, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=2)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='3(3)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 3, CONCAT('g7-honey-viscosity-experiment', ' 第', 3, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=3)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='4(4)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 4, CONCAT('g7-honey-viscosity-experiment', ' 第', 4, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=4)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='5(5)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 5, CONCAT('g7-honey-viscosity-experiment', ' 第', 5, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=5)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='6(6)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 6, CONCAT('g7-honey-viscosity-experiment', ' 第', 6, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=6)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='7(7)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 7, CONCAT('g7-honey-viscosity-experiment', ' 第', 7, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=7)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='8(8)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 8, CONCAT('g7-honey-viscosity-experiment', ' 第', 8, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=8)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='9(9)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 9, CONCAT('g7-honey-viscosity-experiment', ' 第', 9, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=9)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='10(10)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 10, CONCAT('g7-honey-viscosity-experiment', ' 第', 10, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=10)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='11(11)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 11, CONCAT('g7-honey-viscosity-experiment', ' 第', 11, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=11)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='12(12)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 12, CONCAT('g7-honey-viscosity-experiment', ' 第', 12, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=12)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '13(13)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='13(13)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 13, CONCAT('g7-honey-viscosity-experiment', ' 第', 13, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=13)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_HONEY', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '14(14)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_HONEY' AND question_id='14(14)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_HONEY', 14, CONCAT('g7-honey-viscosity-experiment', ' 第', 14, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_HONEY' AND page_num=14)
ON DUPLICATE KEY UPDATE updated_at = NOW();
UPDATE trace_ability_mapping_page SET state_count = 2, state_keys_json = JSON_ARRAY('base', 'extended') WHERE batch_code = 'CP11_ISO_HONEY' AND mapping_version_id = @cp11_mv;

-- ===== g7-experiment（batch CP11_ISO_BUN）=====
INSERT INTO te_flows (flow_id, name, url, version, status, definition, description, created_at, updated_at, created_by, published_by, published_at)
VALUES ('cp11-iso-bun', 'CP11 isolated g7-experiment', '/assessment/cp11-bun', '1.0', 'published',
  JSON_OBJECT('purpose', 'cp11-isolated-import', 'pageNums', JSON_ARRAY(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13)),
  'CP11 isolated test flow (non-production)', NOW(), NOW(), 'cp11-seed', 'cp11-seed', NOW())
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 0, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '1', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 1, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '2', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 2, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '3', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 3, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '4', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 4, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '5', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 5, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '6', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 6, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '7', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 7, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '8', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 8, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '9', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 9, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '10', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 10, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '11', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 11, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '12', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-bun', '1.0', 12, 'g7-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '13', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_batch_flows (batch_code, flow_id, flow_version, bound_at, bound_by, is_active, expire_at, metadata, created_at, updated_at)
VALUES ('CP11_ISO_BUN', 'cp11-iso-bun', '1.0', NOW(), 'cp11-seed', 1, NULL, JSON_OBJECT('purpose', 'cp11-isolated-import'), NOW(), NOW())
ON DUPLICATE KEY UPDATE flow_id = VALUES(flow_id), is_active = 1, updated_at = NOW();
INSERT INTO trace_ability_mapping_version (batch_code, mapping_version, status, is_current, aggregation_strategy_version, remark, created_by, created_at, updated_by, updated_at, published_by, published_at)
SELECT 'CP11_ISO_BUN', 'cp11-iso-v1', 'PUBLISHED', 1, 'cp11-isolated', 'CP11 isolated workspace seed', 'cp11-seed', NOW(), 'cp11-seed', NOW(), 'cp11-seed', NOW()
WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_version WHERE batch_code='CP11_ISO_BUN' AND mapping_version='cp11-iso-v1');
SET @cp11_mv = (SELECT mapping_version_id FROM trace_ability_mapping_version WHERE batch_code = 'CP11_ISO_BUN' AND mapping_version = 'cp11-iso-v1' ORDER BY mapping_version_id LIMIT 1);
INSERT INTO trace_ability_mapping_ability (mapping_version_id, batch_code, ability_code, ability_name, enabled, ability_order, weight_metadata, remark, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 'inquiry_design', '探究方案设计能力', 1, 1, NULL, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_ability WHERE mapping_version_id=@cp11_mv AND ability_code='inquiry_design');
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 1, 'ACTIVE', 'inquiry_design', NULL, NULL, 1, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=1);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 2, 'ACTIVE', 'inquiry_design', NULL, NULL, 2, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=2);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 3, 'ACTIVE', 'inquiry_design', NULL, NULL, 3, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=3);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 4, 'ACTIVE', 'inquiry_design', NULL, NULL, 4, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=4);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 5, 'ACTIVE', 'inquiry_design', NULL, NULL, 5, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=5);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 6, 'ACTIVE', 'inquiry_design', NULL, NULL, 6, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=6);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 7, 'ACTIVE', 'inquiry_design', NULL, NULL, 7, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=7);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 8, 'ACTIVE', 'inquiry_design', NULL, NULL, 8, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=8);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 9, 'ACTIVE', 'inquiry_design', NULL, NULL, 9, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=9);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 10, 'ACTIVE', 'inquiry_design', NULL, NULL, 10, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=10);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 11, 'ACTIVE', 'inquiry_design', NULL, NULL, 11, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=11);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 12, 'ACTIVE', 'inquiry_design', NULL, NULL, 12, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=12);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_BUN', 13, 'ACTIVE', 'inquiry_design', NULL, NULL, 13, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=13);
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', '1', 1, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='1(1)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', '2', 2, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='2(2)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', '3', 3, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='3(3)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', '4', 4, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='4(4)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', '5', 5, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='5(5)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', '6', 6, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='6(6)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', '7', 7, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='7(7)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', '8', 8, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='8(8)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', '9', 9, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='9(9)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', '10', 10, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='10(10)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', '11', 11, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='11(11)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', '12', 12, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='12(12)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '13(13)', '13', 13, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='13(13)');
INSERT INTO batch_dimension_definition (batch_code, subject_id, subject_name, dimension_code, dimension_name, secondary_dimension_code, secondary_dimension_name, weight, description, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', 'inquiry_competence', '探究能力', NULL, NULL, 1.000, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM batch_dimension_definition WHERE batch_code='CP11_ISO_BUN' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND dimension_code='inquiry_competence');
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='1(1)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 1, CONCAT('g7-experiment', ' 第', 1, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=1)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='2(2)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 2, CONCAT('g7-experiment', ' 第', 2, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=2)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='3(3)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 3, CONCAT('g7-experiment', ' 第', 3, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=3)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='4(4)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 4, CONCAT('g7-experiment', ' 第', 4, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=4)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='5(5)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 5, CONCAT('g7-experiment', ' 第', 5, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=5)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='6(6)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 6, CONCAT('g7-experiment', ' 第', 6, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=6)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='7(7)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 7, CONCAT('g7-experiment', ' 第', 7, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=7)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='8(8)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 8, CONCAT('g7-experiment', ' 第', 8, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=8)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='9(9)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 9, CONCAT('g7-experiment', ' 第', 9, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=9)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='10(10)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 10, CONCAT('g7-experiment', ' 第', 10, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=10)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='11(11)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 11, CONCAT('g7-experiment', ' 第', 11, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=11)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='12(12)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 12, CONCAT('g7-experiment', ' 第', 12, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=12)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_BUN', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '13(13)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_BUN' AND question_id='13(13)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_BUN', 13, CONCAT('g7-experiment', ' 第', 13, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_BUN' AND page_num=13)
ON DUPLICATE KEY UPDATE updated_at = NOW();
UPDATE trace_ability_mapping_page SET state_count = 2, state_keys_json = JSON_ARRAY('base', 'extended') WHERE batch_code = 'CP11_ISO_BUN' AND mapping_version_id = @cp11_mv;

-- ===== g4-experiment（batch CP11_ISO_G4）=====
INSERT INTO te_flows (flow_id, name, url, version, status, definition, description, created_at, updated_at, created_by, published_by, published_at)
VALUES ('cp11-iso-g4', 'CP11 isolated g4-experiment', '/assessment/cp11-g4', '1.0', 'published',
  JSON_OBJECT('purpose', 'cp11-isolated-import', 'pageNums', JSON_ARRAY(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12)),
  'CP11 isolated test flow (non-production)', NOW(), NOW(), 'cp11-seed', 'cp11-seed', NOW())
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 0, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '1', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 1, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '2', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 2, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '3', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 3, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '4', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 4, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '5', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 5, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '6', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 6, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '7', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 7, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '8', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 8, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '9', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 9, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '10', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 10, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '11', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_flow_steps (flow_id, flow_version, step_index, submodule_id, variant, overrides, transition_page, is_required, created_at)
VALUES ('cp11-iso-g4', '1.0', 11, 'g4-experiment', 'cp11-iso', JSON_OBJECT('purpose', 'cp11-isolated-import'), '12', 1, NOW())
ON DUPLICATE KEY UPDATE transition_page = VALUES(transition_page);
INSERT INTO te_batch_flows (batch_code, flow_id, flow_version, bound_at, bound_by, is_active, expire_at, metadata, created_at, updated_at)
VALUES ('CP11_ISO_G4', 'cp11-iso-g4', '1.0', NOW(), 'cp11-seed', 1, NULL, JSON_OBJECT('purpose', 'cp11-isolated-import'), NOW(), NOW())
ON DUPLICATE KEY UPDATE flow_id = VALUES(flow_id), is_active = 1, updated_at = NOW();
INSERT INTO trace_ability_mapping_version (batch_code, mapping_version, status, is_current, aggregation_strategy_version, remark, created_by, created_at, updated_by, updated_at, published_by, published_at)
SELECT 'CP11_ISO_G4', 'cp11-iso-v1', 'PUBLISHED', 1, 'cp11-isolated', 'CP11 isolated workspace seed', 'cp11-seed', NOW(), 'cp11-seed', NOW(), 'cp11-seed', NOW()
WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_version WHERE batch_code='CP11_ISO_G4' AND mapping_version='cp11-iso-v1');
SET @cp11_mv = (SELECT mapping_version_id FROM trace_ability_mapping_version WHERE batch_code = 'CP11_ISO_G4' AND mapping_version = 'cp11-iso-v1' ORDER BY mapping_version_id LIMIT 1);
INSERT INTO trace_ability_mapping_ability (mapping_version_id, batch_code, ability_code, ability_name, enabled, ability_order, weight_metadata, remark, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 'inquiry_design', '探究方案设计能力', 1, 1, NULL, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_ability WHERE mapping_version_id=@cp11_mv AND ability_code='inquiry_design');
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 1, 'ACTIVE', 'inquiry_design', NULL, NULL, 1, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=1);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 2, 'ACTIVE', 'inquiry_design', NULL, NULL, 2, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=2);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 3, 'ACTIVE', 'inquiry_design', NULL, NULL, 3, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=3);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 4, 'ACTIVE', 'inquiry_design', NULL, NULL, 4, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=4);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 5, 'ACTIVE', 'inquiry_design', NULL, NULL, 5, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=5);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 6, 'ACTIVE', 'inquiry_design', NULL, NULL, 6, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=6);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 7, 'ACTIVE', 'inquiry_design', NULL, NULL, 7, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=7);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 8, 'ACTIVE', 'inquiry_design', NULL, NULL, 8, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=8);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 9, 'ACTIVE', 'inquiry_design', NULL, NULL, 9, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=9);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 10, 'ACTIVE', 'inquiry_design', NULL, NULL, 10, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=10);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 11, 'ACTIVE', 'inquiry_design', NULL, NULL, 11, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=11);
INSERT INTO trace_ability_mapping_page (mapping_version_id, batch_code, page_num, handling_status, primary_ability_code, isomorphic_group_key, isomorphic_group_order, page_order, weight_metadata, reason, state_count, state_keys_json, source_feature_version, source_page_feature_result_id, source_schema_hash, created_at, updated_at)
SELECT @cp11_mv, 'CP11_ISO_G4', 12, 'ACTIVE', 'inquiry_design', NULL, NULL, 12, NULL, 'cp11 isolated seed', NULL, NULL, NULL, NULL, NULL, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM trace_ability_mapping_page WHERE mapping_version_id=@cp11_mv AND page_num=12);
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', '1', 1, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='1(1)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', '2', 2, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='2(2)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', '3', 3, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='3(3)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', '4', 4, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='4(4)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', '5', 5, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='5(5)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', '6', 6, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='6(6)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', '7', 7, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='7(7)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', '8', 8, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='8(8)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', '9', 9, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='9(9)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', '10', 10, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='10(10)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', '11', 11, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='11(11)');
INSERT INTO subject_question_config (batch_code, subject_id, subject_name, question_id, question_no, question_number, question_type, question_type_enum, max_score, difficulty, discrimination, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', '12', 12, 'SUBJECTIVE', 'open_response', 1.00, 0.50, 0.30, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM subject_question_config WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND question_id='12(12)');
INSERT INTO batch_dimension_definition (batch_code, subject_id, subject_name, dimension_code, dimension_name, secondary_dimension_code, secondary_dimension_name, weight, description, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', 'inquiry_competence', '探究能力', NULL, NULL, 1.000, 'cp11 isolated seed', NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM batch_dimension_definition WHERE batch_code='CP11_ISO_G4' AND subject_id='SUBJ_ASSESSMENT_COMBINED' AND dimension_code='inquiry_competence');
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '1(1)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='1(1)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 1, CONCAT('g4-experiment', ' 第', 1, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=1)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '2(2)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='2(2)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 2, CONCAT('g4-experiment', ' 第', 2, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=2)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '3(3)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='3(3)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 3, CONCAT('g4-experiment', ' 第', 3, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=3)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '4(4)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='4(4)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 4, CONCAT('g4-experiment', ' 第', 4, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=4)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '5(5)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='5(5)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 5, CONCAT('g4-experiment', ' 第', 5, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=5)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '6(6)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='6(6)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 6, CONCAT('g4-experiment', ' 第', 6, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=6)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '7(7)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='7(7)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 7, CONCAT('g4-experiment', ' 第', 7, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=7)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '8(8)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='8(8)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 8, CONCAT('g4-experiment', ' 第', 8, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=8)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '9(9)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='9(9)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 9, CONCAT('g4-experiment', ' 第', 9, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=9)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '10(10)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='10(10)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 10, CONCAT('g4-experiment', ' 第', 10, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=10)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '11(11)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='11(11)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 11, CONCAT('g4-experiment', ' 第', 11, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=11)
ON DUPLICATE KEY UPDATE updated_at = NOW();
INSERT INTO question_dimension_mapping (batch_code, subject_id, subject_name, question_id, dimension_code, secondary_dimension_code, weight, created_at, updated_at)
SELECT 'CP11_ISO_G4', 'SUBJ_ASSESSMENT_COMBINED', '综合测评', '12(12)', 'inquiry_competence', NULL, 1.000, NOW(), NOW() WHERE NOT EXISTS (SELECT 1 FROM question_dimension_mapping WHERE batch_code='CP11_ISO_G4' AND question_id='12(12)' AND dimension_code='inquiry_competence');
INSERT INTO report_page_authority_fact_fixture (batch_code, page_num, page_name, page_materials_json, operable_objects_json, constraints_json, system_feedback_json, fixture_version, enabled)
SELECT 'CP11_ISO_G4', 12, CONCAT('g4-experiment', ' 第', 12, '页（隔离夹具）'),
  JSON_ARRAY('隔离联调夹具材料'), JSON_ARRAY('隔离联调夹具可操作对象'),
  JSON_ARRAY('隔离联调夹具约束'), JSON_ARRAY('隔离联调夹具系统反馈'), 'cp11-iso', 1
WHERE NOT EXISTS (SELECT 1 FROM report_page_authority_fact_fixture WHERE batch_code='CP11_ISO_G4' AND page_num=12)
ON DUPLICATE KEY UPDATE updated_at = NOW();
UPDATE trace_ability_mapping_page SET state_count = 2, state_keys_json = JSON_ARRAY('base', 'extended') WHERE batch_code = 'CP11_ISO_G4' AND mapping_version_id = @cp11_mv;

-- 关闭验证码（隔离联调用；登录走账密）
UPDATE sys_config SET config_value = 'false' WHERE config_key = 'sys.account.captchaEnabled';
