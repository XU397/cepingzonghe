/**
 * Honey viscosity physical model.
 *
 * Ported from legacy `src/modules/grade-7-tracking/utils/physicsModel.js` (source of truth).
 * Data source: experiment data table from the grade-7 tracking assessment requirement doc.
 * - Water content options: 15%, 17%, 19%, 21%
 * - Temperature options: 25℃, 30℃, 35℃, 40℃, 45℃
 * - Values: ball fall time in honey (seconds)
 *
 *   ┌────────┬──────┬──────┬──────┬──────┐
 *   │ 温度\含水│ 15%  │ 17%  │ 19%  │ 21%  │
 *   ├────────┼──────┼──────┼──────┼──────┤
 *   │  25℃  │ 16.5 │  5.7 │  2.9 │  1.5 │
 *   │  30℃  │  8.6 │  3.1 │  1.6 │  1.1 │
 *   │  35℃  │  4.8 │  1.8 │  1.0 │  0.7 │
 *   │  40℃  │  2.7 │  1.1 │  0.6 │  0.4 │
 *   │  45℃  │  1.6 │  0.7 │  0.4 │  0.3 │
 *   └────────┴──────┴──────┴──────┴──────┘
 */

const FALL_TIME_DATA: Record<number, Record<number, number>> = {
  15: { 25: 16.5, 30: 8.6, 35: 4.8, 40: 2.7, 45: 1.6 },
  17: { 25: 5.7, 30: 3.1, 35: 1.8, 40: 1.1, 45: 0.7 },
  19: { 25: 2.9, 30: 1.6, 35: 1.0, 40: 0.6, 45: 0.4 },
  21: { 25: 1.5, 30: 1.1, 35: 0.7, 40: 0.4, 45: 0.3 },
};

/**
 * Calculate the fall time of a ball in honey.
 *
 * @param waterContent - water content percentage (15, 17, 19, 21)
 * @param temperature - temperature in celsius (25, 30, 35, 40, 45)
 * @returns fall time in seconds
 */
export function calculateFallTime(waterContent: number, temperature: number): number {
  if (!FALL_TIME_DATA[waterContent]) {
    return 5.0;
  }

  if (!FALL_TIME_DATA[waterContent][temperature]) {
    return 5.0;
  }

  return FALL_TIME_DATA[waterContent][temperature];
}
