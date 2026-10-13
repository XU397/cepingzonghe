-- HCI-CP-13 isolated instance seed (local container hci-xspj-xs01-mysql@13401, database appraisal)
-- New input identities for the post-rename real-flow re-run (CP-12 chain form).
-- Test identities only; no real student data. Passwords are throwaway test values.
-- Flow definitions identical in shape to cp12-seed.sql (single-step experiment modules
-- + bun two-step experiment/questionnaire); only ids/codes are new (CP13*).
USE appraisal;

INSERT INTO `te_batch_info` (`code`,`name`,`unit`,`unit_code`,`status`,`grade`,`url`) VALUES
 ('CP13BAN','CP13香蕉变黑隔离批次','CP13隔离测试','5101140099',1,'8','/flow/cp13-banana'),
 ('CP13HNY','CP13蜂蜜黏度隔离批次','CP13隔离测试','5101140099',1,'7','/flow/cp13-honey'),
 ('CP13BUN','CP13蒸馒头隔离批次','CP13隔离测试','5101140099',1,'7','/flow/cp13-bun'),
 ('CP13G04','CP13火车购票隔离批次','CP13隔离测试','5101140099',1,'4','/flow/cp13-g4');

-- students (pwd = throwaway isolated test value, matches login form input after RSA decrypt)
INSERT INTO `te_student_info` (`batch_code`,`student_code`,`exam_no`,`student_name`,`school_code`,`school_name`,`class_code`,`type`,`pwd`) VALUES
 ('CP13BAN','CP13BAN01S','CP13BAN01','CP13隔离学生一','5101140099','CP13隔离测试学校','1',2,'cp13test01'),
 ('CP13HNY','CP13HNY01S','CP13HNY01','CP13隔离学生二','5101140099','CP13隔离测试学校','1',2,'cp13test02'),
 ('CP13BUN','CP13BUN01S','CP13BUN01','CP13隔离学生三','5101140099','CP13隔离测试学校','1',2,'cp13test03'),
 ('CP13G04','CP13G0401S','CP13G0401','CP13隔离学生四','5101140099','CP13隔离测试学校','1',2,'cp13test04');

-- flow definitions (same shapes as CP-12; new flow ids)
INSERT INTO `te_flows` (`flow_id`,`name`,`url`,`version`,`status`,`definition`,`description`,`created_by`,`published_by`,`published_at`) VALUES
 ('cp13-banana','CP13香蕉变黑完整流程','/flow/cp13-banana','1.0','published',
  '{"steps":[{"submoduleId":"g8-banana-browning-experiment","displayName":"8年级香蕉变黑科学探究","transitionPage":null,"overrides":null}]}',
  'HCI-CP-13 页型改名后真实流程重跑（香蕉）','cp13-seed','cp13-seed',NOW()),
 ('cp13-honey','CP13蜂蜜黏度完整流程','/flow/cp13-honey','1.0','published',
  '{"steps":[{"submoduleId":"g7-honey-viscosity-experiment","displayName":"7年级蜂蜜黏度科学探究","transitionPage":null,"overrides":null}]}',
  'HCI-CP-13 页型改名后真实流程重跑（蜂蜜）','cp13-seed','cp13-seed',NOW()),
 ('cp13-bun','CP13蒸馒头完整流程（实验+问卷）','/flow/cp13-bun','1.0','published',
  '{"steps":[{"submoduleId":"g7-experiment","displayName":"7年级蒸馒头实验","transitionPage":{"title":"实验部分已完成","content":"您已完成蒸馒头实验部分，稍后将进入问卷。","autoNextSeconds":5},"overrides":null},{"submoduleId":"g7-questionnaire","displayName":"7年级蒸馒头问卷","transitionPage":null,"overrides":null}]}',
  'HCI-CP-13 页型改名后真实流程重跑（蒸馒头：实验+问卷分界）','cp13-seed','cp13-seed',NOW()),
 ('cp13-g4','CP13四年级火车购票完整流程','/flow/cp13-g4','1.0','published',
  '{"steps":[{"submoduleId":"g4-experiment","displayName":"4年级火车购票交互","transitionPage":null,"overrides":null}]}',
  'HCI-CP-13 真实流程重跑（g4 对照，包身份应稳定不变）','cp13-seed','cp13-seed',NOW());

INSERT IGNORE INTO `te_batch_flows` (`batch_code`,`flow_id`,`flow_version`,`bound_by`) VALUES
 ('CP13BAN','cp13-banana','1.0','cp13-seed'),
 ('CP13HNY','cp13-honey','1.0','cp13-seed'),
 ('CP13BUN','cp13-bun','1.0','cp13-seed'),
 ('CP13G04','cp13-g4','1.0','cp13-seed');

INSERT IGNORE INTO `te_flow_steps` (`flow_id`,`flow_version`,`step_index`,`submodule_id`,`transition_page`,`overrides`) VALUES
 ('cp13-banana','1.0',0,'g8-banana-browning-experiment',NULL,NULL),
 ('cp13-honey','1.0',0,'g7-honey-viscosity-experiment',NULL,NULL),
 ('cp13-bun','1.0',0,'g7-experiment','{"title":"实验部分已完成","content":"您已完成蒸馒头实验部分，稍后将进入问卷。","autoNextSeconds":5}',NULL),
 ('cp13-bun','1.0',1,'g7-questionnaire',NULL,NULL),
 ('cp13-g4','1.0',0,'g4-experiment',NULL,NULL);

-- te_submodules rows already exist from the CP-12 seed (same submodule ids); INSERT IGNORE for single-file reproducibility.
INSERT IGNORE INTO `te_submodules` (`submodule_id`,`display_name`,`module_type`,`total_pages`) VALUES
 ('g8-banana-browning-experiment','8年级香蕉变黑科学探究','experiment',14),
 ('g7-honey-viscosity-experiment','7年级蜂蜜黏度科学探究','experiment',14),
 ('g7-experiment','7年级蒸馒头实验','experiment',13),
 ('g4-experiment','4年级火车购票交互','experiment',12),
 ('g7-questionnaire','7年级蒸馒头问卷','questionnaire',1);
