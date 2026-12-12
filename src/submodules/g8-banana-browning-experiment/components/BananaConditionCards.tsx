import React from 'react';
import { Thermometer } from 'lucide-react';
import { Fruit } from './banana3d/Fruit';
import styles from '@shared/experiment/observation/Observation.module.css';
export interface BrowningResultRow {
  origin: string;
  temperature: string;
  browning: number;
}
export default function BananaConditionCards({
  results,
  values,
  svg,
}: {
  results: BrowningResultRow[];
  values: number[];
  svg: boolean;
}) {
  return (
    <>
      <div className={styles.corner}>产地</div>
      {results.slice(0, 3).map((g, i) => (
        <div className={styles.temp} key={g.temperature}>
          <span data-temp={i}>
            <Thermometer size={18} />
            {g.temperature}
          </span>
        </div>
      ))}
      {[0, 1].map(i => (
        <div key={i} className={styles.origin} style={{ gridRow: i + 2, gridColumn: 1 }}>
          {results[i * 3].origin}
        </div>
      ))}
      {results.map((g, i) => {
        const pct = Math.round(g.browning * 100) + '%';
        return (
          <div key={i} className={styles.station}>
            <div
              className={styles.model}
              data-sample={i}
              role={svg ? 'img' : undefined}
              aria-label={svg ? g.origin + g.temperature + '香蕉黑变比例' + pct : undefined}
            >
              <i className={styles.shadow} />
              {svg && <Fruit index={i} value={values[i]} />}
            </div>
            <div className={styles.reading} aria-hidden="true">
              <span className={styles.bar}>
                <i style={{ width: pct }} />
              </span>
              <b>{pct}</b>
            </div>
          </div>
        );
      })}
    </>
  );
}
