import React from 'react';
import { Droplet, Check } from 'lucide-react';
import { Glass } from './honey3d/Glass';
import styles from '@shared/experiment/observation/Observation.module.css';
export interface HoneyBeakerVisual {
  waterContent: number;
  fallTime: number;
}
export default function HoneyViscosityResultDom({
  beakers,
  values,
  running,
  svg,
}: {
  beakers: HoneyBeakerVisual[];
  values: number[];
  running: boolean;
  svg: boolean;
}) {
  return (
    <>
      {beakers.map(({ waterContent, fallTime }, i) => {
        const landed = values[i] === 1;
        return (
          <div key={waterContent} className={styles.station}>
            <div className={styles.topLabel}>
              <Droplet size={18} />
              含水量 <b>{waterContent}%</b>
            </div>
            <div data-sample={i} className={styles.model}>
              <i className={styles.shadow} />
              {svg && (
                <div
                  className={fallTime ? styles.ballFalling : styles.ballIdle}
                  data-testid={'honey-beaker-ball-' + waterContent}
                  style={{ animationDuration: fallTime + 's' }}
                >
                  <Glass index={i} value={values[i]} />
                </div>
              )}
            </div>
            <div className={styles.reading}>
              {running && (
                <span className={styles.fall}>
                  {landed ? (
                    <>
                      <Check size={17} />
                      已到底
                    </>
                  ) : (
                    '下落中'
                  )}
                </span>
              )}
              <span hidden={running}>
                <b data-testid={svg ? 'honey-beaker-time-' + waterContent : undefined}>
                  {fallTime.toFixed(1)}
                </b>{' '}
                秒
              </span>
            </div>
          </div>
        );
      })}
    </>
  );
}
