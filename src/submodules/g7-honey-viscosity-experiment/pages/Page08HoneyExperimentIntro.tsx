import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page08HoneyExperimentIntro.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import xiaoMingImage from '@/assets/images/小明.png';

// honey page_07 (A1_FLOW transition). Layout mirrors legacy Page09_Transition: character
// section (小明.png + name) + speech bubble + guide text + animated beaker SVG (ball bounce,
// honey fill, scale lines, digital timer). Pure reading page, validatePage returns success.
const Page08HoneyExperimentIntro: React.FC = () => {
  const { getPagePrefix } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_experiment_intro' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <div className={styles.pageContainer}>
      <header className={styles.header}>
        <div className={styles.badge}>7</div>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>蜂蜜变稀：开启探索之旅</h1>
        </div>
      </header>

      <div className={styles.content}>
        <div className={styles.dialogSection}>
          <div className={styles.characterSection}>
            <div className={styles.imageContainer}>
              <img
                src={xiaoMingImage}
                alt="小明"
                className={styles.characterImage}
                onError={e => {
                  e.currentTarget.style.display = 'none';
                  const next = e.currentTarget.nextElementSibling as HTMLElement | null;
                  if (next) next.style.display = 'flex';
                }}
              />
              <div className={styles.imagePlaceholder} style={{ display: 'none' }}>
                <div className={styles.placeholderIcon}>👦</div>
              </div>
            </div>
            <p className={styles.characterName}>小明</p>
          </div>

          <div className={styles.speechBubble}>
            <p className={styles.bubbleText}>
              我想利用落球法测量蜂蜜的黏度，探究温度、含水量与落球时间的关系。
            </p>
          </div>
        </div>

        <div className={styles.bottomSection}>
          <p className={styles.guideText}>
            接下来，就让我们一起加入小明的实验，开启科学探索之旅吧！
          </p>

          <div className={styles.beakerContainer}>
            <svg viewBox="0 0 200 300" className={styles.beakerSvg}>
              <circle cx="100" cy="30" r="15" fill="#95a5a6" stroke="#7f8c8d" strokeWidth="2">
                <animate attributeName="cy" values="30;35;30" dur="2s" repeatCount="indefinite" />
              </circle>

              <g className={styles.beaker}>
                <rect x="60" y="70" width="80" height="180" fill="none" stroke="#34495e" strokeWidth="3" rx="5" />
                <rect x="60" y="250" width="80" height="10" fill="#34495e" rx="5" />
                <rect x="55" y="60" width="90" height="15" fill="#ecf0f1" stroke="#34495e" strokeWidth="2" rx="3" />
                <rect x="65" y="85" width="70" height="160" fill="#f39c12" opacity="0.9" rx="3" />
                <ellipse cx="100" cy="85" rx="35" ry="5" fill="#f1c40f" opacity="0.6" />

                <line x1="125" y1="90" x2="140" y2="90" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="107" x2="140" y2="107" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="124" x2="140" y2="124" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="141" x2="140" y2="141" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="158" x2="140" y2="158" stroke="#34495e" strokeWidth="2" />
                <line x1="125" y1="175" x2="140" y2="175" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="192" x2="140" y2="192" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="209" x2="140" y2="209" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="226" x2="140" y2="226" stroke="#34495e" strokeWidth="1.5" />
                <line x1="125" y1="243" x2="140" y2="243" stroke="#34495e" strokeWidth="1.5" />

                <text x="145" y="95" fontSize="10" fill="#34495e" fontWeight="600">100</text>
                <text x="145" y="163" fontSize="10" fill="#34495e" fontWeight="600">50</text>
                <text x="145" y="248" fontSize="10" fill="#34495e" fontWeight="600">0</text>
              </g>

              <rect x="67" y="85" width="8" height="150" fill="white" opacity="0.2" rx="2" />

              <g className={styles.timer}>
                <rect x="50" y="270" width="100" height="25" fill="#2c3e50" stroke="#34495e" strokeWidth="2" rx="4" />
                <rect x="55" y="274" width="90" height="17" fill="#1a1a1a" rx="2" />
                <text
                  x="100"
                  y="286"
                  fontSize="10"
                  fill="#00ff00"
                  fontFamily="monospace"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  00:00.00
                </text>
                <circle cx="60" cy="282" r="1.5" fill="#e74c3c" opacity="0.8" />
                <circle cx="140" cy="282" r="1.5" fill="#27ae60" opacity="0.8" />
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page08HoneyExperimentIntro;
