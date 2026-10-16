import React, { useCallback, useRef, useState } from 'react';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page04BananaBrowningReading.module.css';
import BananaDistributionMap from '../components/BananaDistributionMap';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  BananaAssemblyProvider,
  DeclarativeSlot,
  DeclarationInstructionText,
  useBananaDeclarationInstance,
} from '../declarative/BananaAssemblyPage';

import xjbs01 from '@assets/images/xjbs01.jpg';
import xjbs02 from '@assets/images/xjbs02.jpg';
import xjbs03 from '@assets/images/xjbs03.jpg';
import xjbs04 from '@assets/images/xjbs04.jpg';
import xjbs05 from '@assets/images/xjbs05.jpg';
import xjbs06 from '@assets/images/xjbs06.jpg';
import xjbs11 from '@assets/images/xjbs11.jpg';

/**
 * HCI-CP-05 迁移：因素选择（Q2）由声明组装渲染共享多选组
 * （DeclarativeMultiChoice，fieldId=factor_selection，选项与弹层素材
 * 身份同源声明）；五条资料的弹层查看（OPEN_MODAL/CLOSE_MODAL）为
 * banana 专有部件，保留原实现与采集语义。
 */

const RESOURCE_ITEMS: ReadonlyArray<{
  readonly id: string;
  readonly title: string;
  readonly traceContentId?: string;
}> = [
  { id: 'card_1', title: '香蕉变色之谜', traceContentId: 'factor_card_1' },
  { id: 'card_2', title: '香蕉种植分布图', traceContentId: 'factor_card_2' },
  { id: 'card_3', title: '香蕉网店评论区', traceContentId: 'factor_card_3' },
  { id: 'card_4', title: '果店员工宝典', traceContentId: 'factor_card_4' },
  { id: 'card_5', title: '香蕉"泡药"真相', traceContentId: 'factor_card_5' },
];

function OverlayContentLayer1() {
  return (
    <div className={styles.layerOneGrid}>
      <div className={styles.layerOneCol}>
        <p className={styles.layerOneText}>
          香蕉皮和果肉中含有多酚类物质和多酚氧化酶。它们平时在细胞中被隔开。
          一旦香蕉被碰伤或挤压，细胞结构被破坏，这两类物质就会接触。
        </p>
        <img src={xjbs01} alt="香蕉变色原理示意1" className={styles.layerOneImage} />
      </div>
      <div className={styles.layerOneCol}>
        <p className={styles.layerOneText}>
          在有氧气时，酚类物质和多酚氧化酶会发生反应，先变成棕色的醌，再进一步变成黑色素，
          这样香蕉就变黑了。
        </p>
        <img src={xjbs02} alt="香蕉变色原理示意2" className={styles.layerOneImage} />
      </div>
    </div>
  );
}

function OverlayContentLayer2() {
  return <BananaDistributionMap />;
}

function OverlayContentLayer3() {
  return (
    <div className={styles.reviewContainer}>
      <div className={styles.reviewBlock}>
        <div className={styles.reviewUserRow}>
          <img src={xjbs11} alt="用户头像" className={styles.reviewAvatar} />
          <span className={styles.reviewUserName}>用户评价</span>
        </div>
        <p className={styles.reviewText}>
          香蕉个头很大，口感甜糯，家人都说好吃，打算再多买些！不过发现个别香蕉有磕碰的黑斑，
          请问这种情况还能吃吗？
        </p>
      </div>
      <img src={xjbs03} alt="香蕉评价配图" className={styles.reviewImage} />
      <div className={styles.reviewReplyBlock}>
        <div className={styles.replyLabel}>商家回复</div>
        <p className={styles.reviewText}>
          感谢您对小店的支持！我们会继续努力提供更好的服务，期待您的再次光临！关于香蕉皮的黑斑问题，
          这是果皮破损后的自然现象，只要果肉完好，没有异味就可以放心食用。不过建议尽快食用哦，
          这样口感会更好呢！
        </p>
      </div>
    </div>
  );
}

/**
 * R3-1：保存方法正文唯一源自任务声明（factor_card_4 content.body，
 * "标题：正文"以换行分节）；本组件只做结构与素材（图片/序号）呈现，
 * 不得维护第二份正文副本。
 */
function OverlayContentLayer4() {
  const materialInstance = useBananaDeclarationInstance('page_03_factor_selection', 'inst_factor_card_4');
  const sections = (materialInstance?.content?.body || '')
    .split('\n')
    .map(section => section.trim())
    .filter(Boolean)
    .map(section => {
      const separator = section.indexOf('：');
      return separator === -1
        ? { title: '', text: section }
        : { title: section.slice(0, separator), text: section.slice(separator + 1) };
    });

  return (
    <div className={styles.guideContainer}>
      <img src={xjbs04} alt="保鲜膜包裹香蕉" className={styles.guideImage} />
      {sections.map((section, index) => (
        <div className={styles.guideSection} key={section.title || index}>
          <span className={styles.guideSectionIcon} aria-hidden="true">
            {index + 1}
          </span>
          <div className={styles.guideSectionContent}>
            <h4 className={styles.guideSectionTitle}>{section.title}</h4>
            <p className={styles.guideSectionText}>{section.text}</p>
          </div>
        </div>
      ))}
      <img src={xjbs05} alt="香蕉保存示意" className={styles.guideImage} />
    </div>
  );
}

function OverlayContentLayer5() {
  return (
    <div className={styles.newsContainer}>
      <img src={xjbs06} alt="香蕉保鲜场景" className={styles.newsImage} />
      <p className={styles.newsText}>
        近日，网传"香蕉浸泡乳白色不明液体"的视频引发关注，有网友怀疑是甲醛。
        相关部门回应称，该液体实为经国家批准的香蕉保鲜剂。
      </p>
      <p className={styles.newsText}>
        香蕉产自热带、亚热带地区，是市场上常年供应的鲜果。因其采摘后易遭真菌侵染，
        变黑腐烂，必须立即保鲜。该保鲜剂具有低毒、易降解，用量和残留均符合国际标准，
        可放心食用。
      </p>
    </div>
  );
}

function renderOverlayById(overlayId: string): React.ReactNode {
  switch (overlayId) {
    case 'card_1':
      return <OverlayContentLayer1 />;
    case 'card_2':
      return <OverlayContentLayer2 />;
    case 'card_3':
      return <OverlayContentLayer3 />;
    case 'card_4':
      return <OverlayContentLayer4 />;
    case 'card_5':
      return <OverlayContentLayer5 />;
    default:
      return null;
  }
}

const Page04BananaBrowningReading: React.FC = () => {
  const { collectAnswer, answers, getPagePrefix } = useG8BananaBrowningContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'banana_browning_reading' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const modalOpenedAtRef = useRef(0);
  const [openOverlayId, setOpenOverlayId] = useState<string | null>(null);

  const handleOpenOverlay = useCallback(
    (item: (typeof RESOURCE_ITEMS)[number]) => {
      setOpenOverlayId(item.id);
      modalOpenedAtRef.current = Date.now();
      if (item.traceContentId) {
        traceLogger?.openModal(item.traceContentId, {
          source: 'material_card',
          source_ui_id: item.id,
          title: item.title,
        });
      }
    },
    [traceLogger]
  );

  const handleCloseOverlay = useCallback(() => {
    if (!openOverlayId) return;
    const openItem = RESOURCE_ITEMS.find(item => item.id === openOverlayId);
    if (openItem?.traceContentId) {
      traceLogger?.closeModal(openItem.traceContentId, Date.now() - modalOpenedAtRef.current, {
        source: 'material_card',
        source_ui_id: openOverlayId,
      });
    }
    setOpenOverlayId(null);
  }, [traceLogger, openOverlayId]);

  return (
    <BananaAssemblyProvider
      standardPageId="page_03_factor_selection"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <header className={styles.header}>
          <div className={styles.badge}>3</div>
          <div className={styles.headerContent}>
            <h1 className={styles.title}>香蕉变黑：资料阅读</h1>
          </div>
        </header>

        <div className={styles.instructionCard}>
          <p className={styles.instructionText}>
            <DeclarationInstructionText
              standardPageId="page_03_factor_selection"
              fieldId="reading_instruction"
              highlightTerms={['请点击并查看资料']}
              highlightClassName={styles.readingEmphasis}
            />
          </p>
        </div>

        <div className={styles.content}>
          <div className={styles.leftPanel}>
            <div className={styles.infoCenter}>
              {RESOURCE_ITEMS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.infoButton}
                  onClick={() => handleOpenOverlay(item)}
                >
                  <span className={styles.buttonIcon}>{idx + 1}</span>
                  <span className={styles.buttonText}>{item.title}</span>
                </button>
              ))}
            </div>
          </div>

          <div className={styles.rightPanel}>
            <div className={styles.taskSection}>
              <DeclarativeSlot
                standardPageId="page_03_factor_selection"
                instanceId="inst_factor_selection"
              />
            </div>
          </div>
        </div>

        {openOverlayId && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={RESOURCE_ITEMS.find(r => r.id === openOverlayId)?.title ?? '资料弹层'}
            className={`${styles.overlayBackdrop} ${openOverlayId === 'card_2' ? styles.overlayBackdropMap : ''}`}
            onClick={handleCloseOverlay}
            onKeyDown={e => {
              if (e.key === 'Escape') handleCloseOverlay();
            }}
          >
            <div
              role="document"
              className={`${styles.overlayCard} ${openOverlayId === 'card_2' ? styles.overlayCardWide : ''}`}
              onClick={e => e.stopPropagation()}
              onKeyDown={e => e.stopPropagation()}
            >
              <div className={styles.overlayHeader}>
                <h3 className={styles.overlayTitle}>
                  {RESOURCE_ITEMS.find(r => r.id === openOverlayId)?.title ?? ''}
                </h3>
                <button
                  type="button"
                  className={styles.overlayCloseBtn}
                  onClick={handleCloseOverlay}
                  aria-label="关闭"
                >
                  &times;
                </button>
              </div>
              <div className={styles.overlayBody}>{renderOverlayById(openOverlayId)}</div>
            </div>
          </div>
        )}
      </div>
    </BananaAssemblyProvider>
  );
};

export default Page04BananaBrowningReading;
