import { describe, expect, it, vi } from 'vitest';
import { createPageTraceLogger } from '@shared/services/submission/trace/logger';
import {
  CONTENT_REGISTRY_HASH,
  CONTENT_REGISTRY_VERSION,
  FIELD_REGISTRY_HASH,
  FIELD_REGISTRY_VERSION,
  RULE_CONFIG_HASH,
  RULE_CONFIG_VERSION,
  TRACE_SCHEMA_VERSION,
} from '@shared/services/submission/trace/contracts';
import type { TracePageLike } from '@shared/services/submission/trace/types';

const page: TracePageLike = {
  legacyPageId: 'legacy_page',
  standardPageId: 'standard_page',
  pageIndex: 1,
  pageType: 'B1_TEXT_SINGLE',
  lifecycleMode: 'l2-trace',
  requiredFields: [],
};

const collectOperations = () => {
  const operations: Array<Record<string, any>> = [];
  return {
    operations,
    logOperation: (operation: Record<string, any>) => operations.push(operation),
  };
};

describe('createPageTraceLogger registryMetadata extension', () => {
  it('keeps banana v2.2 registry literals by default (backward compatible)', () => {
    const { operations, logOperation } = collectOperations();
    const logger = createPageTraceLogger({ page, pageNumber: '1.01', logOperation });
    logger.startPage();
    expect(operations).toHaveLength(1);
    const metadata = operations[0].value.metadata;
    expect(metadata.schema_version).toBe(TRACE_SCHEMA_VERSION);
    expect(metadata.field_registry_version).toBe(FIELD_REGISTRY_VERSION);
    expect(metadata.field_registry_hash).toBe(FIELD_REGISTRY_HASH);
    expect(metadata.content_registry_version).toBe(CONTENT_REGISTRY_VERSION);
    expect(metadata.content_registry_hash).toBe(CONTENT_REGISTRY_HASH);
    expect(metadata.rule_config_version).toBe(RULE_CONFIG_VERSION);
    expect(metadata.rule_config_hash).toBe(RULE_CONFIG_HASH);
  });

  it('uses task-scoped registry literals when registryMetadata is provided', () => {
    const { operations, logOperation } = collectOperations();
    const logger = createPageTraceLogger({
      page,
      pageNumber: '1.01',
      logOperation,
      registryMetadata: {
        schemaVersion: 'hci-common-l2-contract-1.1.0',
        fieldRegistryVersion: 'hci-representative-field-registry-1.1.0',
        fieldRegistryHash: 'a'.repeat(64),
        contentRegistryVersion: 'hci-representative-content-registry-1.1.0',
        contentRegistryHash: 'b'.repeat(64),
        ruleConfigVersion: RULE_CONFIG_VERSION,
        ruleConfigHash: RULE_CONFIG_HASH,
      },
    });
    logger.startPage();
    expect(operations).toHaveLength(1);
    const metadata = operations[0].value.metadata;
    expect(metadata.schema_version).toBe('hci-common-l2-contract-1.1.0');
    expect(metadata.field_registry_version).toBe('hci-representative-field-registry-1.1.0');
    expect(metadata.field_registry_hash).toBe('a'.repeat(64));
    expect(metadata.content_registry_version).toBe('hci-representative-content-registry-1.1.0');
    expect(metadata.content_registry_hash).toBe('b'.repeat(64));
    // 未覆盖的字段保持默认
    expect(metadata.rule_config_version).toBe(RULE_CONFIG_VERSION);
  });

  it('emit:false returns the operation draft without dispatching to logOperation', () => {
    const logOperation = vi.fn();
    const logger = createPageTraceLogger({ page, pageNumber: '1.01', logOperation });
    const draft = logger.emit(
      'START_PAGE',
      {},
      { targetId: 'page', targetType: 'page', emit: false }
    );
    expect(logOperation).not.toHaveBeenCalled();
    expect(draft.eventType).toBe('START_PAGE');
    expect(draft.targetElement).toBe('P1.01_page');
    expect(draft.value.page_id).toBe('standard_page');
  });
});
