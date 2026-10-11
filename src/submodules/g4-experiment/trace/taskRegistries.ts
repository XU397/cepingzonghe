import { BUILTIN_COMPONENT_DECLARATIONS } from '@shared/assembly/builtinComponentDeclarations';
import {
  buildTaskFieldRegistry,
  buildTaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import { sha256SyncUtf8 } from '@shared/utils/sha256Sync';
import hciContractJson from '@shared/services/submission/trace/contracts/hci_common_l2_contract.v1.1.0.json';
import { G4_TASK_DECLARATION } from '../declaration';

/**
 * g4 任务级 registry（HCI-CP-08）：从任务声明（declaration.ts）同源构建。
 *
 * 与完整迁移模块（banana/honey/g7）从 generated/ 导出产物读取不同，
 * g4 是部分迁移票——本票不导出合同包（MODULE_EXPORTS 不含 g4），
 * registry 在运行时按同一构建函数（buildTaskFieldRegistry/
 * buildTaskContentRegistry）+ 同一 digest（sha256）从声明构建。CP-09/10
 * 完成全部 12 页迁移并正式导出后，generated/ 产物与运行时构建共用
 * 同一函数与声明源，registry 身份语义一致。
 */

const contract = hciContractJson as {
  contract_id: string;
  contract_version: string;
};

/** 事件 schema_version 字面量：从合同 JSON 同源组合（不手写第二份） */
export const G4_SCHEMA_VERSION_LITERAL = `${contract.contract_id}-${contract.contract_version}`;

export const g4FieldRegistry = buildTaskFieldRegistry(
  G4_TASK_DECLARATION,
  BUILTIN_COMPONENT_DECLARATIONS,
  sha256SyncUtf8
);

export const g4ContentRegistry = buildTaskContentRegistry(
  G4_TASK_DECLARATION,
  BUILTIN_COMPONENT_DECLARATIONS,
  sha256SyncUtf8
);
