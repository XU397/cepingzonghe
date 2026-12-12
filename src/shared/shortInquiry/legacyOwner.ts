import type { ShortInquiryProps } from './types';

export interface StudentIdentity {
  batchCode: string;
  examNo: string;
}

/**
 * A previous login does not establish who created a module's old values.
 * Never infer or write ownership. Unscoped old keys remain untouched.
 */
export function ownsLegacyDraft(
  moduleId: string,
  student: StudentIdentity,
  flow: ShortInquiryProps['flowContext']
) {
  if (
    !student.batchCode ||
    !student.examNo ||
    !flow?.flowId ||
    flow.submoduleId !== moduleId ||
    !Number.isInteger(flow.stepIndex) ||
    flow.stepIndex < 0
  )
    return false;
  try {
    const raw = localStorage.getItem(`module.${moduleId}.shortInquiry.legacyOwner`);
    if (!raw) return false;
    const owner = JSON.parse(raw);
    return (
      owner?.moduleId === moduleId &&
      owner.batchCode === student.batchCode &&
      owner.examNo === student.examNo &&
      owner.flowId === flow.flowId &&
      owner.stepIndex === flow.stepIndex
    );
  } catch {
    return false;
  }
}
