/** Timezones offered in pickers (budget period, profile). Vietnam first: most users are there. */
export const TIMEZONES = [
  "Asia/Ho_Chi_Minh",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];

/** The device's IANA timezone, or null when the browser doesn't say. */
export function deviceTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** Picker options: the current value and the device zone are always present, list order kept. */
export function timezoneOptions(current: string, device: string | null): string[] {
  return [...new Set([...TIMEZONES, device, current].filter((z): z is string => Boolean(z)))];
}
