import React from 'react';
import type { ShortTask } from '@shared/shortInquiry/types';
import { PAGE_CONFIGS } from './mapping';
import { BACKGROUND_SECONDS, MIN_CHARS, NOTICE_SECONDS, TASK_DECLARATION } from './declaration';
import { windModel } from './windModel';
import { WindDiagram } from './WindDiagram';
import { WindChart } from './WindChart';
import { restoreLegacy } from './restoreLegacy';
import panorama from './assets/images/pv-sand-background.jpg';
import withPanel from './assets/images/experiment-with-panel.png';
import noPanel from './assets/images/experiment-no-panel.png';
import styles from './styles/Wind.module.css';

function SitePhoto() {
  return <img src={panorama} className={styles.photo} alt="库布齐沙漠光伏治沙项目现场" />;
}

function SitePair() {
  return <div className={styles.pair}>
    {[[withPanel, '有板区'], [noPanel, '无板区']].map(([src, label]) =>
      <figure key={label}><img src={src} alt={label + '风速仪布置示意图'} /><figcaption>{label}</figcaption></figure>)}
  </div>;
}

export const task: ShortTask = {
  declaration: TASK_DECLARATION, mapping: PAGE_CONFIGS,
  noticeSeconds: NOTICE_SECONDS, backgroundSeconds: BACKGROUND_SECONDS,
  minChars: { design: MIN_CHARS, reason: MIN_CHARS }, trimForLength: true,
  submitNotice: false, accent: '#14697a',
  coverClassName: styles.cover,
  media: { 2: SitePhoto, 3: SitePair, 7: WindChart },
  restoreLegacy,
  experiment: {
    ...windModel, Svg: WindDiagram,
    loadScene: () => import('./WindScene'),
    renderReading: ({ result, running }) => <div className={styles.readings}>
      {(['withPanel', 'noPanel'] as const).map(zone =>
        <div key={zone}>
          <span>{zone === 'withPanel' ? '有板区' : '无板区'}</span>
          {running ? '采样中' : result ? <span><strong>{result[zone].toFixed(2)}</strong> 米/秒</span> : '未测量'}
        </div>)}
    </div>,
    history(subPageNum, runs) {
      const last = runs.at(-1);
      if (![5, 6].includes(subPageNum) || !last || !windModel.canRun(last.params)) return null;
      return { suffix: '实验历史', data: {
        heightLevel: last.params.height, withPanelSpeed: last.result.withPanel,
        noPanelSpeed: last.result.noPanel, timestamp: last.timestamp,
      } };
    },
  },
};
