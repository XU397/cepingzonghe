import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import { DeclarationInstructionText } from '../declarative/BunAssemblyPage';
import introImage from '@/assets/images/P1.jpg';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';

/**
 * HCI-CP-07 迁移：情景介绍页（page_01_intro，A1_FLOW）。正文唯一源自
 * 声明（intro_content_bun），背景图沿用原素材；无必答字段。
 */
const Page02Intro: React.FC = () => {
  const { getPagePrefix } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  useTracePageStart({
    pageId: 'Page_02_Introduction' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  return (
    <div
      className={`${styles.pageContainer} ${layout.introPage}`}
      style={{ backgroundImage: `url(${introImage})` }}
    >
      <div className={layout.introCard}>
        <h1 className={styles.pageTitle} style={{ fontSize: '34px', color: '#2d5b8e' }}>
          蒸馒头
        </h1>
        <p className={layout.introText}>
          <DeclarationInstructionText standardPageId="page_01_intro" fieldId="intro_content_bun" />
        </p>
      </div>
    </div>
  );
};

export default Page02Intro;
