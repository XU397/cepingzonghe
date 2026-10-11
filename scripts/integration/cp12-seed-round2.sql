-- HCI-CP-12 fix round 1 seed (local container hci-xspj-xs01-mysql@13401, database appraisal)
-- Test identities only; no real student data. Passwords are throwaway test values.
-- Reuses the five round-1 flows (cp12-honey / cp12-g4 / cp12-bun) with FRESH
-- batches so the round-1 baseline tables (66 rows) stay untouched as controls.
USE appraisal;

INSERT INTO `te_batch_info` (`code`,`name`,`unit`,`unit_code`,`status`,`grade`,`url`) VALUES
 ('CP12HNY2','CP12蜂蜜黏度修复轮批次','CP12隔离测试','5101140099',1,'7','/flow/cp12-honey'),
 ('CP12G042','CP12火车购票修复轮批次','CP12隔离测试','5101140099',1,'4','/flow/cp12-g4'),
 ('CP12BUN3','CP12蒸馒头修复轮批次','CP12隔离测试','5101140099',1,'7','/flow/cp12-bun');

INSERT INTO `te_student_info` (`batch_code`,`student_code`,`exam_no`,`student_name`,`school_code`,`school_name`,`class_code`,`type`,`pwd`) VALUES
 ('CP12HNY2','CP12HNY02S','CP12HNY02','CP12修复轮学生一','5101140099','CP12隔离测试学校','1',2,'cp12t102'),
 ('CP12G042','CP12G0402S','CP12G0402','CP12修复轮学生二','5101140099','CP12隔离测试学校','1',2,'cp12t202'),
 ('CP12BUN3','CP12BUN03S','CP12BUN03','CP12修复轮学生三','5101140099','CP12隔离测试学校','1',2,'cp12t302');

INSERT IGNORE INTO `te_batch_flows` (`batch_code`,`flow_id`,`flow_version`,`bound_by`) VALUES
 ('CP12HNY2','cp12-honey','1.0','cp12-seed-r2'),
 ('CP12G042','cp12-g4','1.0','cp12-seed-r2'),
 ('CP12BUN3','cp12-bun','1.0','cp12-seed-r2');
