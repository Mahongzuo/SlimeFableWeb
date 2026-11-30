/** Unified Beijing (UTC+8) calendar day string YYYY-MM-DD used across all daily systems. */
export const beijingDay = (now = Date.now()) => new Date(now + 8 * 3600000).toISOString().slice(0, 10);
