import { flagLabel } from './flags';

export interface SessionSummary {
  startedAt: number;
  endedAt: number;
  baselinePulse: number | null;
  baselineBreathing: number | null;
  peakPulse: number | null;
  alerts: number;
  flags: readonly string[];
  hungUp: boolean;
}

export const SCAM_CHECKLIST: readonly string[] = [
  'Call your bank using the number on the back of your card or on its official website.',
  'Change any password or PIN you shared, and turn on two-step sign-in.',
  'Tell your bank if you read out a code or moved money, even if you are not sure.',
  'Report the call to your national fraud reporting service.',
];

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function peakDelta(summary: Pick<SessionSummary, 'peakPulse' | 'baselinePulse'>): number | null {
  if (summary.peakPulse == null || summary.baselinePulse == null) return null;
  return Math.round(summary.peakPulse - summary.baselinePulse);
}

export function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

/** Plain-text summary for the "Copy summary" button. No identifiers, no raw data. */
export function summaryText(s: SessionSummary): string {
  const lines: string[] = ['Stay Safe Pulse: call summary', ''];
  lines.push(`Duration: ${formatDuration(s.endedAt - s.startedAt)}`);
  if (s.baselinePulse != null) lines.push(`Calm pulse: ${Math.round(s.baselinePulse)} bpm`);
  if (s.peakPulse != null) {
    const d = peakDelta(s);
    lines.push(`Highest pulse: ${Math.round(s.peakPulse)} bpm${d == null ? '' : ` (${signed(d)} bpm vs calm)`}`);
  }
  lines.push(`Pressure alerts: ${s.alerts}`);
  lines.push(`Red flags ticked: ${s.flags.length === 0 ? 'none' : s.flags.map(flagLabel).join(', ')}`);
  if (s.hungUp) lines.push('You hung up after an alert.');
  lines.push('', 'If this was a scam:');
  for (const item of SCAM_CHECKLIST) lines.push(`- ${item}`);
  lines.push('', 'Not a medical device. Camera-based estimates for awareness only.');
  return lines.join('\n');
}
