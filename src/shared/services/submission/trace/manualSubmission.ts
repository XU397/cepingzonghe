import type { PageTraceLogger } from './logger';

export function logBlockedManualSubmission(logger: PageTraceLogger | null | undefined, missingFields: string[]) {
  logger?.submitAttempt({
    validationStatus: 'blocked',
    missingFields,
    targetId: 'next_button',
    submitTrigger: 'next_button',
    metadata: { actor: 'student' },
  });
}

export function buildManualL2Mark<Mark extends { operationList: Array<{ eventType: string }> }>({
  logger,
  flowContext,
  createAttemptId,
  buildMark,
  selectOperations,
  successMetadata = { missing_fields: [], submit_trigger: 'next_button', actor: 'student' },
}: {
  logger: PageTraceLogger;
  flowContext: Record<string, unknown> | null;
  createAttemptId?: () => string;
  buildMark: () => Mark;
  selectOperations: (_operations: Mark['operationList']) => Mark['operationList'];
  successMetadata?: { missing_fields: string[]; submit_trigger: 'next_button'; actor: 'student' };
}) {
  // Generate both drafts in the established order before snapshotting the mark.
  const startPage = logger.emit('START_PAGE', {}, {
    targetId: 'page',
    targetType: 'page',
    metadata: { actor: 'system', flow_context: flowContext },
    emit: false,
  });
  const attempt = logger.emit('SUBMIT_ATTEMPT', {
    submit_attempt_id: createAttemptId?.() ?? `submit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    validation_status: 'success',
  }, {
    targetId: 'next_button',
    targetType: 'button',
    metadata: successMetadata,
    emit: false,
  });
  const baseMark = buildMark();
  const operations = selectOperations(baseMark.operationList);
  const hasStartPage = operations.some(operation => operation.eventType === 'START_PAGE');
  const operationList = [
    ...(!hasStartPage ? [{ ...startPage, value: { ...startPage.value } }] : []),
    ...operations,
    { ...attempt, value: { ...attempt.value } },
  ].map((operation, index) => ({ ...operation, code: index + 1 }));
  return { ...baseMark, operationList };
}

type ManualValidation = { ok: true } | { ok: false; message: string; logBlocked: () => void };

export async function submitManualPage({
  flushCollectors,
  validate,
  setValidationError,
  submit,
  clearOperations,
  advance,
}: {
  flushCollectors: () => void;
  validate: () => ManualValidation;
  setValidationError: (_message: string) => void;
  submit: () => Promise<boolean>;
  clearOperations: () => void;
  advance: () => void;
}): Promise<boolean> {
  flushCollectors();
  const validation = validate();
  if (!validation.ok) {
    setValidationError(validation.message);
    validation.logBlocked();
    return false;
  }

  setValidationError('');
  if (!(await submit())) return false;
  clearOperations();
  advance();
  return true;
}
