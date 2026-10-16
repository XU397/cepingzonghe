import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import { DeclarationInstructionText, useBunDeclarationInstance } from '../declarative/BunAssemblyPage';
import mamaImage from '@/assets/images/04-1.png';
import xiaomingImage from '@/assets/images/04-2.png';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';

const ComparisonData: React.FC<{ instanceId: string }> = ({ instanceId }) => {
  const instance = useBunDeclarationInstance('page_04_transition', instanceId);
  return <>{instance?.content?.body.split('|').map((line, index) => (
    <span className={layout.comparisonLine} key={index}>{line}</span>
  ))}</>;
};

/**
 * HCI-CP-07 迁移：假设聚焦（page_04_transition，A1_FLOW）。叙述正文与
 * 妈妈/小明对比卡数据（35°C/4小时 vs 30°C/6小时）唯一源自声明；
 * 无必答字段。
 */
const Page05HypothesisFocus: React.FC = () => {
  const { getPagePrefix } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  useTracePageStart({
    pageId: 'Page_10_Hypothesis_Focus' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  return (
    <div className={styles.pageContainer}>
      <h1 className={styles.pageTitle}>蒸馒头</h1>
      <div style={{ background: '#fdfdfe', padding: 22, borderRadius: 12, boxShadow: '0 3px 15px rgba(0,0,0,0.07)' }}>
        <p style={{ fontSize: '1.05em', lineHeight: 1.8, marginBottom: 16, color: '#455a64', textIndent: '2em' }}>
          <DeclarationInstructionText
            standardPageId="page_04_transition"
            fieldId="hypothesis_narrative_bun"
            highlightTerms={['发酵温度', '时间']}
            highlightClassName={styles.highlight}
          />
        </p>

        <div className={styles.hypothesisCards}>
          <div className={styles.personCard}>
            <div className={styles.personCardData}>
              <strong>妈妈：</strong>
              <ComparisonData instanceId="inst_card_mama" />
            </div>
            <img src={mamaImage} alt="妈妈" className={styles.personImage} />
            <div className={styles.personName}>妈妈</div>
          </div>
          <div className={styles.personCard}>
            <div className={styles.personCardData} style={{ borderColor: '#f8bbd9' }}>
              <strong>小明：</strong>
              <ComparisonData instanceId="inst_card_xiaoming" />
            </div>
            <img src={xiaomingImage} alt="小明" className={styles.personImage} />
            <div className={styles.personName}>小明</div>
          </div>
        </div>

        <p className={styles.closingBanner}>
          <DeclarationInstructionText standardPageId="page_04_transition" fieldId="hypothesis_closing_bun" />
        </p>
      </div>
    </div>
  );
};

export default Page05HypothesisFocus;
