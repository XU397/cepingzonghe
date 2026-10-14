import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import { DeclarationInstructionText } from '../declarative/BunAssemblyPage';
import introImage from '@/assets/images/P1.jpg';
import styles from '../styles/SharedPage.module.css';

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
      className={styles.pageContainer}
      style={{
        position: 'relative',
        overflow: 'hidden',
        minHeight: '100%',
        backgroundImage: `url(${introImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div
        style={{
          backgroundColor: 'rgba(255, 255, 255, 0.85)',
          padding: '60px 48px',
          borderRadius: 14,
          marginTop: 60,
          boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
        }}
      >
        <h1 className={styles.pageTitle} style={{ fontSize: '34px', color: '#2d5b8e' }}>
          蒸馒头
        </h1>
        <p style={{ fontSize: '1.25em', lineHeight: 1.8, color: '#333', textAlign: 'justify', textIndent: '2em', margin: 0 }}>
          <DeclarationInstructionText standardPageId="page_01_intro" fieldId="intro_content_bun" />
        </p>
      </div>
    </div>
  );
};

export default Page02Intro;
