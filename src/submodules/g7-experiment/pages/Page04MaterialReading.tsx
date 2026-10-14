import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  BunAssemblyProvider,
} from '../declarative/BunAssemblyPage';
import { getDeclarationPageByStandardPageId } from '../declaration';
import processImage from '@/assets/images/P4.png';
import principleImage from '@/assets/images/P4-2.png';
import techniquesImage from '@/assets/images/P4-3.png';
import discussionImage from '@/assets/images/P4-4.jpg';
import yeastImage from '@/assets/images/P4-5.jpg';
import styles from '../styles/SharedPage.module.css';

/**
 * HCI-CP-07 迁移：资料阅读与因素选择（page_03_factor_selection，C1）。
 * 六因素多选由声明组装渲染共享多选组件（factor_selection，6 选项）；
 * 五条资料弹层为蒸馒头专有部件，OPEN_MODAL/CLOSE_MODAL 采集（旧
 * material 弹层语义；content_id 与声明 resource_card_* 同源）。
 * 说明正文唯一源自声明 reading_instruction_bun。
 */
interface ResourceItem {
  id: string;
  text: string;
  title: string;
  image?: string;
  traceContentId: string;
  /** 弹层含正文分节（原理/酵母用量为文字型素材：正文同源自声明） */
  bodySections?: string[];
  formula?: string;
}

const RESOURCE_ITEMS: ResourceItem[] = [
  {
    id: 'process',
    text: '📖 蒸馒头全流程',
    title: '蒸馒头全流程',
    image: processImage,
    traceContentId: 'resource_card_process',
  },
  {
    id: 'principle',
    text: '🧪 发酵原理趣话',
    title: '面团发酵原理',
    image: principleImage,
    traceContentId: 'resource_card_principle',
  },
  {
    id: 'techniques',
    text: '💡 发酵技巧讲堂',
    title: '发酵技巧讲堂',
    image: techniquesImage,
    traceContentId: 'resource_card_techniques',
  },
  {
    id: 'discussion',
    text: '💬 发酵问题讨论',
    title: '发酵问题讨论',
    image: discussionImage,
    traceContentId: 'resource_card_discussion',
  },
  {
    id: 'yeastDosage',
    text: '⚖️ 酵母用量秘籍',
    title: '酵母粉用量说明',
    image: yeastImage,
    traceContentId: 'resource_card_yeast_dosage',
  },
];

const Page04MaterialReading: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_04_Material_Reading_Factor_Selection' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  const [openModalId, setOpenModalId] = useState<string | null>(null);
  const modalOpenedAtRef = useRef(0);

  // 文字型素材正文从声明 content.body（'|' 分节）解析——页面不维护副本
  const declarationBody = useCallback((contentId: string): string[] => {
    const body = getDeclarationPageByStandardPageId('page_03_factor_selection')
      ?.instances.find(inst => inst.fieldId === contentId)
      ?.content?.body || '';
    return body.split('|');
  }, []);

  const handleOpenModal = useCallback(
    (item: ResourceItem) => {
      setOpenModalId(item.id);
      modalOpenedAtRef.current = Date.now();
      traceLogger?.openModal(item.traceContentId, {
        source: 'material_card',
        source_ui_id: item.id,
        title: item.title,
      });
    },
    [traceLogger]
  );

  const handleCloseModal = useCallback(() => {
    if (!openModalId) {
      return;
    }
    const openItem = RESOURCE_ITEMS.find(item => item.id === openModalId);
    if (openItem) {
      traceLogger?.closeModal(
        openItem.traceContentId,
        Date.now() - modalOpenedAtRef.current,
        {
          source: 'material_card',
          source_ui_id: openItem.id,
        }
      );
    }
    setOpenModalId(null);
  }, [openModalId, traceLogger]);

  const currentModal = openModalId
    ? RESOURCE_ITEMS.find(item => item.id === openModalId)
    : undefined;

  return (
    <BunAssemblyProvider
      standardPageId="page_03_factor_selection"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <h1 className={styles.pageTitle}>蒸馒头: 资料阅读</h1>

        <div className={styles.twoColumnLayout}>
          <div className={styles.leftPanel} style={{ background: '#e9f5ff', borderRadius: 12, padding: 18 }}>
            <h2 style={{ marginTop: 0, color: '#0056b3', borderBottom: '2px solid #0056b3', paddingBottom: 10 }}>
              信息中心
            </h2>
            <ul className={styles.materialLinks}>
              {RESOURCE_ITEMS.map(item => (
                <li key={item.id}>
                  <button
                    type="button"
                    className={styles.materialLinkButton}
                    onClick={() => handleOpenModal(item)}
                  >
                    {item.text}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.rightPanel} style={{ background: '#fff8e1', borderRadius: 12, padding: 18, flex: 2 }}>
            <p style={{ marginTop: 0, fontSize: '1.05em', lineHeight: 1.6, textIndent: '2em', marginBottom: 16 }}>
              <DeclarationInstructionText
                standardPageId="page_03_factor_selection"
                fieldId="reading_instruction_bun"
                highlightTerms={['请点击并查看资料']}
                highlightClassName={styles.highlight}
              />
            </p>
            <DeclarativeSlot
              standardPageId="page_03_factor_selection"
              instanceId="inst_factor_selection"
            />
          </div>
        </div>
      </div>

      {currentModal && (
        <div
          className={styles.modalOverlay}
          onClick={event => {
            if (event.target === event.currentTarget) {
              handleCloseModal();
            }
          }}
        >
          <div className={styles.modalContent} role="dialog" aria-label={currentModal.title}>
            <button
              type="button"
              className={styles.modalCloseButton}
              onClick={handleCloseModal}
              aria-label="关闭资料"
              data-testid="material-modal-close"
            >
              ×
            </button>
            {(currentModal.traceContentId === 'resource_card_principle' ||
              currentModal.traceContentId === 'resource_card_yeast_dosage') &&
              declarationBody(currentModal.traceContentId).map((section, index) =>
                section.includes('×') && section.includes('=') ? (
                  <p key={index} className={styles.modalFormula}>{section}</p>
                ) : index === 0 ? (
                  <h3 key={index} className={styles.modalTitle}>{section}</h3>
                ) : (
                  <p key={index} className={styles.modalParagraph}>{section}</p>
                )
              )}
            {currentModal.image && (
              <img src={currentModal.image} alt={currentModal.title} className={styles.modalImage} />
            )}
          </div>
        </div>
      )}
    </BunAssemblyProvider>
  );
};

export default Page04MaterialReading;
