export const AUTO_SUMMARY_KEY = 'ai_auto_summary_enabled';
export const AUTO_SUMMARY_DELAY_MS = 8_000;
export const AUTO_SUMMARY_INPUT_LIMIT = 12_000;
export const AUTO_SUMMARY_OVERLAP = 600;

export function readAutoSummaryEnabled(): boolean {
  try {
    return localStorage.getItem(AUTO_SUMMARY_KEY) === 'true';
  } catch {
    return false;
  }
}
