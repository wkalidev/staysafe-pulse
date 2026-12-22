/**
 * Plain-language messages for SmartSpectra error codes.
 * Numbers mirror `SmartSpectraErrorCode` from @smartspectra/node-sdk.
 */
export const ErrorCode = {
  kOk: 0,
  kInvalidState: 1,
  kAuthenticationFailed: 2,
  kConfigurationFailed: 3,
  kCreditExhausted: 4,
  kNetworkError: 5,
  kServerError: 6,
  kInputUnavailable: 7,
  kProcessingFailed: 8,
  kFrameConversionFailed: 9,
  kNonMonotonicTimestamp: 10,
  kTimestampGap: 11,
  kMetricNotAuthorized: 13,
  kSustainedLowFrameRate: 14,
} as const;

/** App-level codes, outside the SDK range. */
export const AppErrorCode = {
  missingApiKey: 1001,
  sdkUnavailable: 1002,
  startFailed: 1003,
} as const;

const MESSAGES: Record<number, string> = {
  [ErrorCode.kInvalidState]: 'The measurement got out of step. Try again.',
  [ErrorCode.kAuthenticationFailed]: 'Your SmartSpectra API key was not accepted. Check SMARTSPECTRA_API_KEY in your .env file.',
  [ErrorCode.kConfigurationFailed]: 'The measurement could not be set up. Your API key may not include pulse metrics.',
  [ErrorCode.kCreditExhausted]: 'Your Presage measurement credits are used up. Check your plan at physiology.presagetech.com.',
  [ErrorCode.kNetworkError]: "Can't reach the SmartSpectra service. Check your internet connection.",
  [ErrorCode.kServerError]: 'The SmartSpectra service had a problem. Try again in a moment.',
  [ErrorCode.kInputUnavailable]: "Can't open the camera. Close other apps that use it, then try again.",
  [ErrorCode.kProcessingFailed]: 'The measurement stopped unexpectedly.',
  [ErrorCode.kFrameConversionFailed]: 'The camera sent a picture format we could not read.',
  [ErrorCode.kNonMonotonicTimestamp]: 'The camera clock jumped. Try again.',
  [ErrorCode.kTimestampGap]: 'The camera paused for too long. Try again.',
  [ErrorCode.kMetricNotAuthorized]: 'Your API key is not enabled for pulse measurement.',
  [ErrorCode.kSustainedLowFrameRate]:
    'The camera ran too slowly to measure. Close other apps or add more light, then try again.',
  [AppErrorCode.missingApiKey]:
    'No API key found. Copy .env.example to .env and add your SMARTSPECTRA_API_KEY, or run npm run dev:sim.',
  [AppErrorCode.sdkUnavailable]: 'The SmartSpectra SDK could not load on this computer.',
  [AppErrorCode.startFailed]: 'The camera could not start.',
};

export function errorMessage(code: number, fallback?: string): string {
  return MESSAGES[code] ?? fallback ?? 'Something went wrong with the measurement.';
}
