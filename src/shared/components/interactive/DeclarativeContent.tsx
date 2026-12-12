import { useEffect, type ReactNode } from 'react';
import { useAssemblyPage } from '@shared/assembly/runtime/AssemblyPageProvider';
import type { InstanceDeclaration } from '@shared/assembly/types';
import styles from './declarative.module.css';

/**
 * 声明式内容呈现块（hci.content.block）。
 *
 * 挂载曝光记 CONTENT_EXPOSE（actor=system，系统呈现）；
 * 学生点击素材记 CONTENT_ACTIVATE（actor=student，主动关注）。
 * 系统呈现与学生操作通过 actor 元数据区分，默认可见不冒充主动关注证据。
 */
export default function DeclarativeContent({
  instance,
  classNames = {},
  renderBody,
}: {
  instance: InstanceDeclaration;
  renderBody?: (text: string) => ReactNode;
  classNames?: { root?: string; title?: string; body?: string };
}) {
  const { traceLogger } = useAssemblyPage();
  const content = instance.content;

  useEffect(() => {
    traceLogger?.emit(
      'CONTENT_EXPOSE',
      { content_id: instance.fieldId },
      {
        targetId: instance.fieldId,
        targetType: 'content',
        metadata: { actor: 'system' },
      }
    );
  }, [instance.fieldId, traceLogger]);

  if (!content) {
    return null;
  }

  const handleMaterialActivate = (material: string) => {
    traceLogger?.contentActivate(instance.fieldId, 'content', {
      actor: 'student',
      material,
    });
  };

  return (
    <section
      className={classNames.root ?? styles.declarativeBlock}
      data-declarative-instance={instance.instanceId}
      aria-label={content.title || '内容呈现'}
    >
      {content.title && (
        <h3 className={classNames.title ?? styles.contentTitle}>{content.title}</h3>
      )}
      {renderBody ? renderBody(content.body) : (
        <p className={classNames.body ?? styles.contentBody}>{content.body}</p>
      )}
      {content.materials && content.materials.length > 0 && (
        <div className={styles.materialRow}>
          {content.materials.map(material => (
            <button
              key={material}
              type="button"
              className={styles.materialChip}
              onClick={() => handleMaterialActivate(material)}
            >
              {material}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
