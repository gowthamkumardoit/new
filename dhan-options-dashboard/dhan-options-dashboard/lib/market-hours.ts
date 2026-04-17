/**
 * Market hours, holidays, and trading-day utilities for NSE/BSE.
 */

// ── Holiday data (verified from NSE circulars) ─────────────────────────────

const HOLIDAYS: Record<number, string[]> = {
  2025: [
    "2025-02-26", // Mahashivratri
    "2025-03-14", // Holi
    "2025-03-31", // Id-Ul-Fitr (Ramadan)
    "2025-04-10", // Shri Mahavir Jayanti
    "2025-04-14", // Dr. Ambedkar Jayanti
    "2025-04-18", // Good Friday
    "2025-05-01", // Maharashtra Day
    "2025-08-15", // Independence Day
    "2025-08-27", // Ganesh Chaturthi
    "2025-10-02", // Mahatma Gandhi Jayanti / Dussehra
    "2025-10-21", // Diwali - Laxmi Puja
    "2025-10-22", // Diwali - Balipratipada
    "2025-11-05", // Prakash Gurpurb Sri Guru Nanak Dev
    "2025-12-25", // Christmas
  ],
  2026: [
    "2026-01-15", // Maharashtra Municipal Elections
    "2026-01-26", // Republic Day
    "2026-03-03", // Holi
    "2026-03-26", // Shri Ram Navami
    "2026-03-31", // Shri Mahavir Jayanti
    "2026-04-03", // Good Friday
    "2026-04-14", // Dr. Ambedkar Jayanti
    "2026-05-01", // Maharashtra Day
    "2026-05-28", // Bakri Id
    "2026-06-26", // Muharram
    "2026-09-14", // Ganesh Chaturthi
    "2026-10-02", // Mahatma Gandhi Jayanti
    "2026-10-20", // Dussehra
    "2026-11-10", // Diwali - Balipratipada
    "2026-11-24", // Prakash Gurpurb Sri Guru Nanak Dev
    "2026-12-25", // Christmas
  ],
};

// Common holidays fallback for years not explicitly listed
const COMMON_HOLIDAYS = [
  [1, 26],  // Republic Day
  [3, 14],  // Holi (approximate)
  [4, 14],  // Dr. Ambedkar Jayanti
  [5, 1],   // Maharashtra Day
  [8, 15],  // Independence Day
  [10, 2],  // Gandhi Jayanti
  [12, 25], // Christmas
];

/**
 * Returns the set of holiday dates (YYYY-MM-DD) for a given year.
 */
export function getMarketHolidays(year: number): Set<string> {
  if (HOLIDAYS[year]) return new Set(HOLIDAYS[year]);

  // Fallback: common fixed holidays
  const pad = (n: number) => String(n).padStart(2, "0");
  return new Set(COMMON_HOLIDAYS.map(([m, d]) => `${year}-${pad(m)}-${pad(d)}`));
}

/**
 * Check if a given date string (YYYY-MM-DD) is a market holiday.
 */
export function isHoliday(dateStr: string): boolean {
  const year = parseInt(dateStr.slice(0, 4), 10);
  return getMarketHolidays(year).has(dateStr);
}

/**
 * Check if a given date is a trading day (not weekend, not holiday).
 */
export function isTradingDay(date: Date = new Date()): boolean {
  const day = date.getDay();
  if (day === 0 || day === 6) return false; // Weekend
  const dateStr = date.toISOString().slice(0, 10);
  return !isHoliday(dateStr);
}

/**
 * Get the reason why today is not a trading day.
 */
export function getNonTradingReason(date: Date = new Date()): string | null {
  const day = date.getDay();
  if (day === 0) return "Sunday";
  if (day === 6) return "Saturday";
  const dateStr = date.toISOString().slice(0, 10);
  const year = date.getFullYear();
  const holidays = HOLIDAYS[year];
  if (holidays?.includes(dateStr)) {
    // Find the holiday name from the comment
    const names: Record<string, string> = {
      "2026-01-15": "Maharashtra Municipal Elections",
      "2026-01-26": "Republic Day",
      "2026-03-03": "Holi",
      "2026-03-26": "Shri Ram Navami",
      "2026-03-31": "Shri Mahavir Jayanti",
      "2026-04-03": "Good Friday",
      "2026-04-14": "Dr. Ambedkar Jayanti",
      "2026-05-01": "Maharashtra Day",
      "2026-05-28": "Bakri Id",
      "2026-06-26": "Muharram",
      "2026-09-14": "Ganesh Chaturthi",
      "2026-10-02": "Mahatma Gandhi Jayanti",
      "2026-10-20": "Dussehra",
      "2026-11-10": "Diwali - Balipratipada",
      "2026-11-24": "Prakash Gurpurb Sri Guru Nanak Dev",
      "2026-12-25": "Christmas",
      "2025-02-26": "Mahashivratri",
      "2025-03-14": "Holi",
      "2025-03-31": "Id-Ul-Fitr",
      "2025-04-10": "Shri Mahavir Jayanti",
      "2025-04-14": "Dr. Ambedkar Jayanti",
      "2025-04-18": "Good Friday",
      "2025-05-01": "Maharashtra Day",
      "2025-08-15": "Independence Day",
      "2025-08-27": "Ganesh Chaturthi",
      "2025-10-02": "Mahatma Gandhi Jayanti / Dussehra",
      "2025-10-21": "Diwali - Laxmi Puja",
      "2025-10-22": "Diwali - Balipratipada",
      "2025-11-05": "Prakash Gurpurb Sri Guru Nanak Dev",
      "2025-12-25": "Christmas",
    };
    return names[dateStr] ?? "Market Holiday";
  }
  return null;
}

/**
 * Find the last (most recent) trading day on or before the given date.
 * Walks backward skipping weekends and holidays.
 */
export function getLastTradingDay(from: Date = new Date()): Date {
  const dt = new Date(from);
  // If currently before market open, start from yesterday
  const h = dt.getHours(), m = dt.getMinutes();
  if (h * 60 + m < 555) dt.setDate(dt.getDate() - 1); // Before 9:15 AM

  for (let i = 0; i < 10; i++) {
    if (isTradingDay(dt)) return dt;
    dt.setDate(dt.getDate() - 1);
  }
  return dt; // Shouldn't reach here in practice
}

/**
 * Check if Indian stock market is currently open.
 * NSE/BSE: Monday-Friday, 9:15 AM – 3:30 PM IST, excluding holidays.
 */
export function isMarketOpen(): boolean {
  const now = new Date();
  if (!isTradingDay(now)) return false;

  const h = now.getHours();
  const m = now.getMinutes();
  const timeMinutes = h * 60 + m;

  // 9:15 AM = 555, 3:30 PM = 930
  return timeMinutes >= 555 && timeMinutes <= 930;
}
