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
