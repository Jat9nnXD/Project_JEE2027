import type { PercentileBenchmark } from '../types/database';

export interface PercentileEstimate {
  available: boolean;
  estimatedPercentileMin: number | null;
  estimatedPercentileMax: number | null;
  estimatedPercentilePoint: number | null;
  expectedRankMin: number | null;
  expectedRankMax: number | null;
  isShiftSpecific: boolean;
  datasetName: string;
  explanation: string;
}

/**
 * Computes an estimated JEE Main percentile & rank range from historical
 * score-versus-percentile benchmarks. Never invents data when scale != 300
 * or no benchmark matches.
 */
export function estimatePercentile(
  totalScore: number,
  maxMarks: number,
  benchmarks: PercentileBenchmark[],
  testShift?: string
): PercentileEstimate {
  if (maxMarks !== 300 || benchmarks.length === 0) {
    return {
      available: false,
      estimatedPercentileMin: null,
      estimatedPercentileMax: null,
      estimatedPercentilePoint: null,
      expectedRankMin: null,
      expectedRankMax: null,
      isShiftSpecific: false,
      datasetName: '',
      explanation:
        maxMarks !== 300
          ? `Insufficient data for a reliable estimate (this test is ${maxMarks} marks; historical JEE Main Paper 1 percentile benchmarks apply to 300-mark full-length papers).`
          : 'Insufficient data for a reliable estimate (no active historical score-vs-percentile dataset found).',
    };
  }

  const active = benchmarks.filter((b) => b.is_active);
  const shiftMatches = testShift
    ? active.filter((b) => b.shift && b.shift.toLowerCase() === testShift.toLowerCase())
    : [];

  const pool = shiftMatches.length > 0 ? shiftMatches : active.filter((b) => !b.shift);
  const isShiftSpecific = shiftMatches.length > 0;

  const matched = pool.find(
    (b) => totalScore >= Number(b.min_score) && totalScore <= Number(b.max_score)
  );

  if (!matched) {
    return {
      available: false,
      estimatedPercentileMin: null,
      estimatedPercentileMax: null,
      estimatedPercentilePoint: null,
      expectedRankMin: null,
      expectedRankMax: null,
      isShiftSpecific,
      datasetName: '',
      explanation: 'Insufficient data for a reliable estimate for this score range.',
    };
  }

  const minS = Number(matched.min_score);
  const maxS = Number(matched.max_score);
  const pMin = Number(matched.percentile_min);
  const pMax = Number(matched.percentile_max);
  const ratio = maxS > minS ? Math.max(0, Math.min(1, (totalScore - minS) / (maxS - minS))) : 0.5;
  const point = Math.round((pMin + ratio * (pMax - pMin)) * 100) / 100;

  return {
    available: true,
    estimatedPercentileMin: pMin,
    estimatedPercentileMax: pMax,
    estimatedPercentilePoint: point,
    expectedRankMin: matched.rank_min,
    expectedRankMax: matched.rank_max,
    isShiftSpecific,
    datasetName: matched.dataset_name,
    explanation: `Estimated by linear interpolation within the ${minS}–${maxS} score band (${pMin}%–${pMax}%) using "${matched.dataset_name}"${
      isShiftSpecific ? ` (shift-specific: ${testShift})` : ' (aggregate historical reference)'
    }. This is an Estimated Percentile only and not an official NTA percentile.`,
  };
}
