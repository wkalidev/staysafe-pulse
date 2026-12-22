/** The red-flag checklist the user can tick during a call. */
export interface RedFlag {
  id: string;
  label: string;
  icon: string;
}

export const RED_FLAGS: readonly RedFlag[] = [
  { id: 'rushing', label: "They're rushing me", icon: '⏱️' },
  { id: 'code', label: 'They asked for a code', icon: '🔢' },
  { id: 'money', label: 'They want me to move money', icon: '💸' },
  { id: 'bank-id', label: "Caller ID says it's my bank", icon: '🏦' },
  { id: 'stay-on', label: 'They told me not to hang up', icon: '📵' },
];

export function flagLabel(id: string): string {
  return RED_FLAGS.find((f) => f.id === id)?.label ?? id;
}

const KNOWN = new Set(RED_FLAGS.map((f) => f.id));

/**
 * The red flags ticked during one call. The single source of truth: the alert
 * rule reads `count` and the summary reads `ids()`, so they can never disagree.
 */
export class FlagState {
  private readonly ticked = new Set<string>();
  private readonly listeners = new Set<(ids: readonly string[]) => void>();

  constructor(initial: Iterable<string> = []) {
    for (const id of initial) if (KNOWN.has(id)) this.ticked.add(id);
  }

  /** Tick or untick one flag. Unknown ids are ignored. Returns true if anything changed. */
  set(id: string, on: boolean): boolean {
    if (!KNOWN.has(id) || this.ticked.has(id) === on) return false;
    if (on) this.ticked.add(id);
    else this.ticked.delete(id);
    const ids = this.ids();
    for (const fn of this.listeners) fn(ids);
    return true;
  }

  has(id: string): boolean {
    return this.ticked.has(id);
  }

  get count(): number {
    return this.ticked.size;
  }

  /** Ticked flags in checklist order. */
  ids(): string[] {
    return RED_FLAGS.map((f) => f.id).filter((id) => this.ticked.has(id));
  }

  onChange(fn: (ids: readonly string[]) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
