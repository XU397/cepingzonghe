import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import { DeclarationInstructionText } from '../declarative/BunAssemblyPage';
import xiaomingImage from '@/assets/images/04-2.png';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';

/**
 * HCI-CP-07 迁移：过渡到模拟实验（page_07_experiment_intro，A1_FLOW）。
 * 小明对话气泡与引导正文唯一源自声明；无必答字段。
 */
const Page08TransitionSimulation: React.FC = () => {
  const { getPagePrefix } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  useTracePageStart({
    pageId: 'Page_13_Transition_To_Simulation' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  return (
    <div className={`${styles.pageContainer} ${layout.transitionPage}`}>
      <h1 className={styles.pageTitle}>蒸馒头</h1>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20, marginBottom: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 110,
              height: 110,
              borderRadius: '50%',
              backgroundColor: '#fff3e0',
              border: '3px solid #ff9800',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            <img src={xiaomingImage} alt="小明" style={{ width: 92, height: 92, objectFit: 'contain' }} />
          </div>
          <div style={{ fontWeight: 'bold', color: '#ff9800' }}>小明</div>
        </div>

        <div
          style={{
            position: 'relative',
            backgroundColor: '#e3f2fd',
            border: '2px solid #2196f3',
            borderRadius: 18,
            padding: '14px 18px',
            maxWidth: 520,
          }}
        >
          <p style={{ margin: 0, color: '#1565c0', fontWeight: 500 }}>
            <DeclarationInstructionText
              standardPageId="page_07_experiment_intro"
              fieldId="experiment_intro_bubble_bun"
            />
          </p>
        </div>
      </div>

      <p style={{ fontSize: '1.05em', lineHeight: 1.8, color: '#333', textIndent: '2em', maxWidth: 680, margin: '0 auto' }}>
        <DeclarationInstructionText
          standardPageId="page_07_experiment_intro"
          fieldId="experiment_intro_narrative_bun"
          highlightTerms={['温度和时间']}
          highlightClassName={styles.highlight}
        />
      </p>
    </div>
  );
};

export default Page08TransitionSimulation;
