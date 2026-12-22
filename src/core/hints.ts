/**
 * Friendly tips for SmartSpectra `validationStatus` codes.
 *
 * The numbers mirror `ValidationCode` from @smartspectra/node-sdk. They are
 * copied here so this module stays pure and never loads the native SDK.
 */
export const ValidationCode = {
  kOk: 0,
  kNoFaceFound: 1,
  kMultipleFacesFound: 2,
  kFaceNotCentered: 3,
  kFaceSizeOutOfRange: 4,
  kTooDark: 5,
  kTooBright: 6,
  kChestNotVisible: 7,
  kCameraTuning: 10,
  kFrameRateTooLow: 11,
  kExcessiveMotion: 12,
  kFaceTooClose: 13,
  kFaceTooFar: 14,
  kFaceTooHigh: 15,
  kFaceTooLow: 16,
  kFaceNotForward: 17,
} as const;

export type HintTone = 'ok' | 'info' | 'tip';

export interface Hint {
  tone: HintTone;
  /** Short, plain sentence shown under the numbers. */
  text: string;
  /** Emoji shown before the tip. Decorative, hidden from screen readers. */
  icon: string;
}

const HINTS: Record<number, Hint> = {
  [ValidationCode.kOk]: { tone: 'ok', icon: '✅', text: 'Good signal. Keep breathing normally.' },
  [ValidationCode.kNoFaceFound]: { tone: 'tip', icon: '🙂', text: "We can't see your face. Look at the camera." },
  [ValidationCode.kMultipleFacesFound]: {
    tone: 'tip',
    icon: '👤',
    text: 'More than one face is in view. Only the person who agreed should be on camera.',
  },
  [ValidationCode.kFaceNotCentered]: { tone: 'tip', icon: '🎯', text: 'Move so your face is in the middle of the frame.' },
  [ValidationCode.kFaceSizeOutOfRange]: { tone: 'tip', icon: '↔️', text: 'Sit about an arm’s length from the camera.' },
  [ValidationCode.kTooDark]: { tone: 'tip', icon: '💡', text: "It's a bit dark. Turn on a light or face a window." },
  [ValidationCode.kTooBright]: { tone: 'tip', icon: '🌤️', text: 'Too much light behind or on you. Try softer light.' },
  [ValidationCode.kChestNotVisible]: { tone: 'tip', icon: '🫁', text: 'Lean back a little so your shoulders are in view.' },
  [ValidationCode.kCameraTuning]: { tone: 'info', icon: '⏳', text: 'The camera is adjusting. One moment.' },
  [ValidationCode.kFrameRateTooLow]: {
    tone: 'tip',
    icon: '🐢',
    text: 'The camera is running slowly. Close other apps that use the camera.',
  },
  [ValidationCode.kExcessiveMotion]: { tone: 'tip', icon: '🧘', text: 'Try to keep your head still for a moment.' },
  [ValidationCode.kFaceTooClose]: { tone: 'tip', icon: '↩️', text: "You're a little close. Lean back slightly." },
  [ValidationCode.kFaceTooFar]: { tone: 'tip', icon: '↪️', text: "You're a little far. Move closer to the camera." },
  [ValidationCode.kFaceTooHigh]: { tone: 'tip', icon: '⬇️', text: 'Lower the camera or sit up so your face is centered.' },
  [ValidationCode.kFaceTooLow]: { tone: 'tip', icon: '⬆️', text: 'Raise the camera or sit up so your face is centered.' },
  [ValidationCode.kFaceNotForward]: { tone: 'tip', icon: '👀', text: 'Face the camera directly.' },
};

const FALLBACK: Hint = { tone: 'info', icon: 'ℹ️', text: 'Adjusting the measurement. Stay where you are.' };

export function hintFor(code: number): Hint {
  return HINTS[code] ?? FALLBACK;
}

export function isOk(code: number): boolean {
  return code === ValidationCode.kOk;
}
