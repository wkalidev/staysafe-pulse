import type { Reading, VitalSample } from './pressure';

/**
 * Minimal structural view of the decoded SmartSpectra `Metrics` message.
 * Only the fields this app reads. Shapes follow the SDK's generated types:
 * `breathing.rate[]` and `cardio.pulseRate[]` are MeasurementWithConfidence,
 * `cardio.hrv[]` carries `rmssd`.
 */
interface MeasurementLike {
  value?: number | null;
  confidence?: number | null;
  stable?: boolean | null;
}
interface HrvLike {
  rmssd?: number | null;
  stable?: boolean | null;
}
export interface DecodedMetricsLike {
  breathing?: { rate?: MeasurementLike[] | null } | null;
  cardio?: { pulseRate?: MeasurementLike[] | null; hrv?: HrvLike[] | null } | null;
}

function lastReading(list: MeasurementLike[] | null | undefined): Reading | null {
  if (!list || list.length === 0) return null;
  const m = list[list.length - 1];
  if (!m || typeof m.value !== 'number') return null;
  const r: Reading = { value: m.value };
  if (typeof m.confidence === 'number') r.confidence = m.confidence;
  if (typeof m.stable === 'boolean') r.stable = m.stable;
  return r;
}

/**
 * Turn one `metrics` event payload into a sample.
 * Each event carries the slice since the previous one, so we keep the latest value.
 * Returns null when the payload has neither pulse nor breathing.
 */
export function extractSample(decoded: DecodedMetricsLike | null | undefined, nowMs: number): VitalSample | null {
  if (!decoded || typeof decoded !== 'object') return null;
  const pulse = lastReading(decoded.cardio?.pulseRate);
  const breathing = lastReading(decoded.breathing?.rate);
  const hrvList = decoded.cardio?.hrv;
  const lastHrv = hrvList && hrvList.length > 0 ? hrvList[hrvList.length - 1] : undefined;
  const hrv = lastHrv && typeof lastHrv.rmssd === 'number' && lastHrv.rmssd > 0 ? lastHrv.rmssd : null;
  if (!pulse && !breathing && hrv == null) return null;
  return { t: nowMs, pulse, breathing, hrv };
}
