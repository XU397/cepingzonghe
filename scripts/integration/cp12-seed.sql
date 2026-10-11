-- HCI-CP-12 isolated instance seed (local container hci-xspj-xs01-mysql@13401, database appraisal)
-- Test identities only; no real student data. Passwords are throwaway test values.
USE appraisal;

CREATE TABLE IF NOT EXISTS `te_batch_info` (
  `code` VARCHAR(32) NOT NULL,
  `name` VARCHAR(128) NOT NULL,
  `unit` VARCHAR(128) DEFAULT NULL,
  `unit_code` VARCHAR(32) NOT NULL,
  `content` TEXT,
  `status` INT(11) NOT NULL DEFAULT 0,
  `desc` TEXT,
  `create_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `grade` VARCHAR(32) DEFAULT NULL,
  `diff` INT(11) DEFAULT 0,
  `url` VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `te_student_info` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `batch_code` VARCHAR(32) NOT NULL,
  `student_code` VARCHAR(32) NOT NULL DEFAULT '',
  `exam_no` VARCHAR(32) NOT NULL,
  `student_name` VARCHAR(64) NOT NULL,
  `school_code` VARCHAR(32) NOT NULL,
  `school_name` VARCHAR(128) NOT NULL,
  `class_code` VARCHAR(16) NOT NULL DEFAULT '',
  `type` INT(11) NOT NULL,
  `pwd` VARCHAR(128) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_exam_no` (`exam_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `te_flows` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `flow_id` VARCHAR(64) NOT NULL,
  `name` VARCHAR(256) NOT NULL,
  `url` VARCHAR(256) NOT NULL,
  `version` VARCHAR(16) NOT NULL DEFAULT '1.0',
  `status` VARCHAR(16) NOT NULL DEFAULT 'draft',
  `definition` JSON NOT NULL,
  `description` TEXT,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` VARCHAR(64),
  `published_by` VARCHAR(64),
  `published_at` DATETIME,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_flow_id_version` (`flow_id`, `version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `te_user_progress` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `exam_no` VARCHAR(64) NOT NULL,
  `batch_code` VARCHAR(64) NOT NULL,
  `flow_id` VARCHAR(64) NOT NULL,
  `step_index` INT NOT NULL DEFAULT 0,
  `module_page_num` VARCHAR(32) DEFAULT '1',
  `page_id` VARCHAR(128) DEFAULT NULL,
  `last_page_number` VARCHAR(32) DEFAULT NULL,
  `last_submit_time` DATETIME DEFAULT NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `completed_at` DATETIME DEFAULT NULL,
  `is_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `total_time_spent` BIGINT DEFAULT 0,
  `metadata` JSON DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_user_progress` (`exam_no`, `batch_code`, `flow_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- batches (one per module run) + one supplementary run for task-timeout observation
INSERT INTO `te_batch_info` (`code`,`name`,`unit`,`unit_code`,`status`,`grade`,`url`) VALUES
 ('CP12BAN','CP12香蕉变黑隔离批次','CP12隔离测试','5101140099',1,'8','/flow/cp12-banana'),
 ('CP12HNY','CP12蜂蜜黏度隔离批次','CP12隔离测试','5101140099',1,'7','/flow/cp12-honey'),
 ('CP12BUN','CP12蒸馒头隔离批次','CP12隔离测试','5101140099',1,'7','/flow/cp12-bun'),
 ('CP12G04','CP12火车购票隔离批次','CP12隔离测试','5101140099',1,'4','/flow/cp12-g4'),
 ('CP12BUN2','CP12蒸馒头计时批次','CP12隔离测试','5101140099',1,'7','/flow/cp12-bun-timer');

-- students (pwd = throwaway isolated test value, matches login form input after RSA decrypt)
INSERT INTO `te_student_info` (`batch_code`,`student_code`,`exam_no`,`student_name`,`school_code`,`school_name`,`class_code`,`type`,`pwd`) VALUES
 ('CP12BAN','CP12BAN01S','CP12BAN01','CP12隔离学生一','5101140099','CP12隔离测试学校','1',2,'cp12test01'),
 ('CP12HNY','CP12HNY01S','CP12HNY01','CP12隔离学生二','5101140099','CP12隔离测试学校','1',2,'cp12test02'),
 ('CP12BUN','CP12BUN01S','CP12BUN01','CP12隔离学生三','5101140099','CP12隔离测试学校','1',2,'cp12test03'),
 ('CP12G04','CP12G0401S','CP12G0401','CP12隔离学生四','5101140099','CP12隔离测试学校','1',2,'cp12test04'),
 ('CP12BUN2','CP12BUN02S','CP12BUN02','CP12隔离学生五','5101140099','CP12隔离测试学校','1',2,'cp12test05');

-- flow definitions
INSERT INTO `te_flows` (`flow_id`,`name`,`url`,`version`,`status`,`definition`,`description`,`created_by`,`published_by`,`published_at`) VALUES
 ('cp12-banana','CP12香蕉变黑完整流程','/flow/cp12-banana','1.0','published',
  '{"steps":[{"submoduleId":"g8-banana-browning-experiment","displayName":"8年级香蕉变黑科学探究","transitionPage":null,"overrides":null}]}',
  'HCI-CP-12 隔离真实浏览器流程（香蕉）','cp12-seed','cp12-seed',NOW()),
 ('cp12-honey','CP12蜂蜜黏度完整流程','/flow/cp12-honey','1.0','published',
  '{"steps":[{"submoduleId":"g7-honey-viscosity-experiment","displayName":"7年级蜂蜜黏度科学探究","transitionPage":null,"overrides":null}]}',
  'HCI-CP-12 隔离真实浏览器流程（蜂蜜）','cp12-seed','cp12-seed',NOW()),
 ('cp12-bun','CP12蒸馒头完整流程（实验+问卷）','/flow/cp12-bun','1.0','published',
  '{"steps":[{"submoduleId":"g7-experiment","displayName":"7年级蒸馒头实验","transitionPage":{"title":"实验部分已完成","content":"您已完成蒸馒头实验部分，稍后将进入问卷。","autoNextSeconds":5},"overrides":null},{"submoduleId":"g7-questionnaire","displayName":"7年级蒸馒头问卷","transitionPage":null,"overrides":null}]}',
  'HCI-CP-12 隔离真实浏览器流程（蒸馒头：实验+问卷分界）','cp12-seed','cp12-seed',NOW()),
 ('cp12-g4','CP12四年级火车购票完整流程','/flow/cp12-g4','1.0','published',
  '{"steps":[{"submoduleId":"g4-experiment","displayName":"4年级火车购票交互","transitionPage":null,"overrides":null}]}',
  'HCI-CP-12 隔离真实浏览器流程（g4）','cp12-seed','cp12-seed',NOW()),
 ('cp12-bun-timer','CP12蒸馒头任务计时观察流程','/flow/cp12-bun-timer','1.0','published',
  '{"steps":[{"submoduleId":"g7-experiment","displayName":"7年级蒸馒头实验（短计时）","transitionPage":null,"overrides":{"timers":{"task":150}}}]}',
  'HCI-CP-12 补充运行：任务计时到期自动提交观察','cp12-seed','cp12-seed',NOW());

-- flow runtime tables (executed as a second batch after initial seed; kept here
-- for single-file reproducibility of the isolated instance)
CREATE TABLE IF NOT EXISTS `te_submodules` (
  `submodule_id` VARCHAR(64) NOT NULL,
  `display_name` VARCHAR(128) NOT NULL,
  `description` TEXT,
  `module_type` VARCHAR(32) NOT NULL DEFAULT 'experiment',
  `version` VARCHAR(16) DEFAULT '1.0',
  `status` VARCHAR(16) NOT NULL DEFAULT 'active',
  `default_timers` JSON,
  `total_pages` INT DEFAULT 0,
  `metadata` JSON,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`submodule_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `te_flow_steps` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `flow_id` VARCHAR(64) NOT NULL,
  `flow_version` VARCHAR(16) NOT NULL DEFAULT '1.0',
  `step_index` INT NOT NULL,
  `submodule_id` VARCHAR(64) NOT NULL,
  `variant` VARCHAR(64),
  `overrides` JSON,
  `transition_page` JSON,
  `is_required` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_flow_step` (`flow_id`, `flow_version`, `step_index`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `te_batch_flows` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `batch_code` VARCHAR(64) NOT NULL,
  `flow_id` VARCHAR(64) NOT NULL,
  `flow_version` VARCHAR(16) NOT NULL DEFAULT '1.0',
  `bound_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `bound_by` VARCHAR(64),
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `expire_at` DATETIME,
  `metadata` JSON,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_batch_code` (`batch_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO `te_batch_flows` (`batch_code`,`flow_id`,`flow_version`,`bound_by`) VALUES
 ('CP12BAN','cp12-banana','1.0','cp12-seed'),
 ('CP12HNY','cp12-honey','1.0','cp12-seed'),
 ('CP12BUN','cp12-bun','1.0','cp12-seed'),
 ('CP12G04','cp12-g4','1.0','cp12-seed'),
 ('CP12BUN2','cp12-bun-timer','1.0','cp12-seed');

INSERT IGNORE INTO `te_flow_steps` (`flow_id`,`flow_version`,`step_index`,`submodule_id`,`transition_page`,`overrides`) VALUES
 ('cp12-banana','1.0',0,'g8-banana-browning-experiment',NULL,NULL),
 ('cp12-honey','1.0',0,'g7-honey-viscosity-experiment',NULL,NULL),
 ('cp12-bun','1.0',0,'g7-experiment','{"title":"实验部分已完成","content":"您已完成蒸馒头实验部分，稍后将进入问卷。","autoNextSeconds":5}',NULL),
 ('cp12-bun','1.0',1,'g7-questionnaire',NULL,NULL),
 ('cp12-g4','1.0',0,'g4-experiment',NULL,NULL),
 ('cp12-bun-timer','1.0',0,'g7-experiment',NULL,'{"timers":{"task":150}}');

INSERT IGNORE INTO `te_submodules` (`submodule_id`,`display_name`,`module_type`,`total_pages`) VALUES
 ('g8-banana-browning-experiment','8年级香蕉变黑科学探究','experiment',14),
 ('g7-honey-viscosity-experiment','7年级蜂蜜黏度科学探究','experiment',14),
 ('g7-experiment','7年级蒸馒头实验','experiment',13),
 ('g4-experiment','4年级火车购票交互','experiment',12),
 ('g7-questionnaire','7年级蒸馒头问卷','questionnaire',1);
