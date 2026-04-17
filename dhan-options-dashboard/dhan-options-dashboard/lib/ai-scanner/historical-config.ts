/**
 * Historical configuration for Indian index derivatives.
 * Lot sizes, expiry days, and regime changes over the last 5 years.
 */

export interface IndexConfig {
  index:            string;
  from:             string;  // YYYY-MM-DD
  to:               string;
  lotSize:          number;
  expiryDay:        string;  // "Monday" | "Tuesday" | ... | "Monthly-LastTuesday"
  weeklyAvailable:  boolean;
  exchange:         "NSE_FNO" | "BSE_FNO";
  securityId:       string;  // Dhan underlying security ID
  instrument:       string;  // "OPTIDX"
  notes:            string;
}

export const HISTORICAL_CONFIGS: IndexConfig[] = [
  // ── NIFTY 50 ───────────────────────────────────────────────────────────────
  {
    index: "NIFTY", from: "2021-01-01", to: "2024-03-31",
    lotSize: 50, expiryDay: "Thursday", weeklyAvailable: true,
    exchange: "NSE_FNO", securityId: "13", instrument: "OPTIDX",
    notes: "Pre-SEBI rule change. Weekly on Thursday.",
  },
  {
    index: "NIFTY", from: "2024-04-01", to: "2024-10-31",
    lotSize: 75, expiryDay: "Thursday", weeklyAvailable: true,
    exchange: "NSE_FNO", securityId: "13", instrument: "OPTIDX",
    notes: "Lot size changed from 50 to 75.",
  },
  {
    index: "NIFTY", from: "2024-11-01", to: "2025-12-31",
    lotSize: 75, expiryDay: "Tuesday", weeklyAvailable: true,
    exchange: "NSE_FNO", securityId: "13", instrument: "OPTIDX",
    notes: "SEBI single-expiry rule. NIFTY moved to Tuesday. Only weekly index on NSE.",
  },
  {
    index: "NIFTY", from: "2026-01-01", to: "2099-12-31",
    lotSize: 65, expiryDay: "Tuesday", weeklyAvailable: true,
    exchange: "NSE_FNO", securityId: "13", instrument: "OPTIDX",
    notes: "Lot size revised from 75 to 65.",
  },

  // ── BANKNIFTY ──────────────────────────────────────────────────────────────
  {
    index: "BANKNIFTY", from: "2021-01-01", to: "2023-03-31",
    lotSize: 25, expiryDay: "Thursday", weeklyAvailable: true,
    exchange: "NSE_FNO", securityId: "25", instrument: "OPTIDX",
    notes: "Weekly on Thursday, lot 25.",
  },
  {
    index: "BANKNIFTY", from: "2023-04-01", to: "2023-08-31",
    lotSize: 15, expiryDay: "Wednesday", weeklyAvailable: true,
    exchange: "NSE_FNO", securityId: "25", instrument: "OPTIDX",
    notes: "Lot reduced to 15. Expiry moved to Wednesday.",
  },
  {
    index: "BANKNIFTY", from: "2023-09-01", to: "2024-10-31",
    lotSize: 15, expiryDay: "Wednesday", weeklyAvailable: true,
    exchange: "NSE_FNO", securityId: "25", instrument: "OPTIDX",
    notes: "Continued at lot 15, Wednesday expiry.",
  },
  {
    index: "BANKNIFTY", from: "2024-11-01", to: "2025-12-31",
    lotSize: 30, expiryDay: "Monthly-LastTuesday", weeklyAvailable: false,
    exchange: "NSE_FNO", securityId: "25", instrument: "OPTIDX",
    notes: "SEBI killed weekly. Monthly only. Lot changed to 30.",
  },
  {
    index: "BANKNIFTY", from: "2026-01-01", to: "2099-12-31",
    lotSize: 30, expiryDay: "Monthly-LastTuesday", weeklyAvailable: false,
    exchange: "NSE_FNO", securityId: "25", instrument: "OPTIDX",
    notes: "Monthly only, lot 30.",
  },

  // ── SENSEX (BSE) ───────────────────────────────────────────────────────────
  {
    index: "SENSEX", from: "2021-01-01", to: "2024-10-31",
    lotSize: 10, expiryDay: "Friday", weeklyAvailable: true,
    exchange: "BSE_FNO", securityId: "51", instrument: "OPTIDX",
    notes: "Weekly on Friday, lot 10.",
  },
  {
    index: "SENSEX", from: "2024-11-01", to: "2024-12-31",
    lotSize: 10, expiryDay: "Thursday", weeklyAvailable: true,
    exchange: "BSE_FNO", securityId: "51", instrument: "OPTIDX",
    notes: "SEBI rule. Moved to Thursday. Only weekly index on BSE.",
  },
  {
    index: "SENSEX", from: "2025-01-01", to: "2099-12-31",
    lotSize: 20, expiryDay: "Thursday", weeklyAvailable: true,
    exchange: "BSE_FNO", securityId: "51", instrument: "OPTIDX",
    notes: "Lot changed from 10 to 20.",
  },
];

// ── Helper functions ─────────────────────────────────────────────────────────

/** Get the config for a specific index on a specific date */
export function getConfigForDate(index: string, date: string): IndexConfig | null {
  return HISTORICAL_CONFIGS.find(c =>
    c.index === index && c.from <= date && c.to >= date
  ) ?? null;
}

/** Get lot size for a specific index on a date */
export function getLotSize(index: string, date: string): number {
  return getConfigForDate(index, date)?.lotSize ?? 65;
}

/** Check if weekly expiry was available for an index on a date */
export function hadWeeklyExpiry(index: string, date: string): boolean {
  return getConfigForDate(index, date)?.weeklyAvailable ?? false;
}

/** Get all regime change dates for an index */
export function getRegimeChanges(index: string): { date: string; description: string }[] {
  return HISTORICAL_CONFIGS
    .filter(c => c.index === index)
    .map(c => ({ date: c.from, description: c.notes }));
}

/** Get all configs for an index */
export function getConfigsForIndex(index: string): IndexConfig[] {
  return HISTORICAL_CONFIGS.filter(c => c.index === index);
}
