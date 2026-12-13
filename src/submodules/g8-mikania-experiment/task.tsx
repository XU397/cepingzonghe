import type { ShortTask } from '@shared/shortInquiry/types';
import { TASK_DECLARATION, minChars, noticeSeconds } from './declaration';
import { PAGE_CONFIGS } from './mapping';
import { restoreLegacy } from './legacy';
import { germination } from './model';
import { observe } from './scene/observation';
import DishSvg from './scene/DishSvg';
import ChartPanel from './components/ChartPanel';
import mikania from './assets/images/薇甘菊.jpg';
import cuscuta from './assets/images/菟丝子.jpg';
import dish from './assets/images/培养皿.jpg';
import styles from './styles/Media.module.css';

function Plants() {
  return (
    <div className={styles.gallery}>
      <figure>
        <img src={mikania} alt="薇甘菊" />
        <figcaption>入侵物种 · 薇甘菊（Kunth in Humb. &amp; al.）</figcaption>
      </figure>
      <figure>
        <img src={cuscuta} alt="菟丝子" />
        <figcaption>生物防治 · 菟丝子（Cuscutachinensis Lam.）</figcaption>
      </figure>
    </div>
  );
}

function Dishes() {
  return (
    <div className={styles.dishes}>
      {germination.parameters[0].values.map((value, i) => (
        <figure key={value}>
          <img src={dish} alt={`培养皿${i + 1} - ${value}mg/ml`} />
          <figcaption>
            培养皿{i + 1} · {value}mg/ml
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export const task: ShortTask = {
  declaration: TASK_DECLARATION,
  mapping: PAGE_CONFIGS,
  noticeSeconds,
  backgroundSeconds: 0,
  minChars,
  trimForLength: false,
  submitNotice: false,
  accent: '#116e58',
  coverClassName: styles.cover,
  restoreLegacy,
  media: { 2: Plants, 3: Dishes, 7: ChartPanel },
  experiment: {
    ...germination,
    Svg: DishSvg,
    loadScene: () => import('./scene/DishScene'),
    renderReading(scene) {
      const { rate } = observe(scene);
      return (
        <>
          薇甘菊发芽率 <strong>{rate === null ? '—' : rate}%</strong>
        </>
      );
    },
  },
};
