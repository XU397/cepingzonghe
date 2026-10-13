-- HCI-CP-14 isolated instance seed (local container hci-xspj-xs01-mysql@13401, database appraisal)
-- New input identities for the CP-14 real-flow re-run (CP-12/13 chain form):
--   bun   1.3.1 -> registry declares plan_table (BE-11 finding 3 fix verification)
--   honey 1.5.1 -> reset/re-run scenario coverage on 1.09 (CP-13 F-S1)
-- Test identities only; no real student data. Passwords are throwaway test values.
USE appraisal;

INSERT INTO `te_batch_info` (`code`,`name`,`unit`,`unit_code`,`status`,`grade`,`url`) VALUES
 ('CP14BUN','CP14蒸馒头隔离批次','CP14隔离测试','5101140099',1,'7','/flow/cp14-bun'),
 ('CP14HNY','CP14蜂蜜黏度隔离批次','CP14隔离测试','5101140099',1,'7','/flow/cp14-honey');

-- students (pwd = throwaway isolated test value, matches login form input after RSA decrypt)
INSERT INTO `te_student_info` (`batch_code`,`student_code`,`exam_no`,`student_name`,`school_code`,`school_name`,`class_code`,`type`,`pwd`) VALUES
 ('CP14BUN','CP14BUN01S','CP14BUN01','CP14隔离学生一','5101140099','CP14隔离测试学校','1',2,'cp14test01'),
 ('CP14HNY','CP14HNY01S','CP14HNY01','CP14隔离学生二','5101140099','CP14隔离测试学校','1',2,'cp14test02');

-- flow definitions (same shapes as cp13-seed.sql; new flow ids)
INSERT INTO `te_flows` (`flow_id`,`name`,`url`,`version`,`status`,`definition`,`description`,`created_by`,`published_by`,`published_at`) VALUES
 ('cp14-bun','CP14蒸馒头完整流程（实验+问卷）','/flow/cp14-bun','1.0','published',
  '{"steps":[{"submoduleId":"g7-experiment","displayName":"7年级蒸馒头实验","transitionPage":{"title":"实验部分已完成","content":"您已完成蒸馒头实验部分，稍后将进入问卷。","autoNextSeconds":5},"overrides":null},{"submoduleId":"g7-questionnaire","displayName":"7年级蒸馒头问卷","transitionPage":null,"overrides":null}]}',
  'HCI-CP-14 registry 补 plan_table 后真实流程重跑（蒸馒头 1.3.1）','cp14-seed','cp14-seed',NOW()),
 ('cp14-honey','CP14蜂蜜黏度完整流程','/flow/cp14-honey','1.0','published',
  '{"steps":[{"submoduleId":"g7-honey-viscosity-experiment","displayName":"7年级蜂蜜黏度科学探究","transitionPage":null,"overrides":null}]}',
  'HCI-CP-14 重置/再运行场景真实覆盖重跑（蜂蜜 1.5.1，F-S1）','cp14-seed','cp14-seed',NOW());

INSERT IGNORE INTO `te_batch_flows` (`batch_code`,`flow_id`,`flow_version`,`bound_by`) VALUES
 ('CP14BUN','cp14-bun','1.0','cp14-seed'),
 ('CP14HNY','cp14-honey','1.0','cp14-seed');

INSERT IGNORE INTO `te_flow_steps` (`flow_id`,`flow_version`,`step_index`,`submodule_id`,`transition_page`,`overrides`) VALUES
 ('cp14-bun','1.0',0,'g7-experiment','{"title":"实验部分已完成","content":"您已完成蒸馒头实验部分，稍后将进入问卷。","autoNextSeconds":5}',NULL),
 ('cp14-bun','1.0',1,'g7-questionnaire',NULL,NULL),
 ('cp14-honey','1.0',0,'g7-honey-viscosity-experiment',NULL,NULL);

-- te_submodules rows already exist from the CP-12 seed (same submodule ids); INSERT IGNORE for single-file reproducibility.
INSERT IGNORE INTO `te_submodules` (`submodule_id`,`display_name`,`module_type`,`total_pages`) VALUES
 ('g7-experiment','7年级蒸馒头实验','experiment',13),
 ('g7-honey-viscosity-experiment','7年级蜂蜜黏度科学探究','experiment',14),
 ('g7-questionnaire','7年级蒸馒头问卷','questionnaire',1);
