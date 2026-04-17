export type Index = "NIFTY" | "BANKNIFTY" | "SENSEX";
export type OptionType = "CE" | "PE" | "BOTH";
export type StrategyStatus = "RUNNING" | "PAUSED" | "STOPPED" | "WAITING";
export type AccountStatus = "ACTIVE" | "IDLE" | "ERROR";

export interface MarketData {
  index: Index;
  ltp: number;
  change: number;
  changePct: number;
}

export interface Strategy {
  id: string;
  name: string;
  index: Index;
  optionType: OptionType;
  strike: string;
  expiry: string;
  entryPremium: number;
  targetPct: number;
  slPct: number;
  lotsPerAccount: number;
  status: StrategyStatus;
  pnlToday: number;
  trades: number;
  winRate: number;
}

export interface Account {
  id: string;
  dhanId: string;
  name: string;
  pnlToday: number;
  capitalDeployed: number;
  openPositions: number;
  status: AccountStatus;
  activeStrategies: string[];
}

export interface ActivityLog {
  id: string;
  time: string;
  message: string;
  accountId: string;
  accountName: string;
  type: "SUCCESS" | "ERROR" | "INFO" | "WARNING";
  strategy?: string;
}

export interface ChartDataPoint {
  time: string;
  pnl: number;
  nifty?: number;
  banknifty?: number;
}

export const STRATEGIES: Strategy[] = [
  {
    id: "s1", name: "Nifty CE Momentum", index: "NIFTY", optionType: "CE",
    strike: "ATM+1", expiry: "Weekly", entryPremium: 80, targetPct: 50,
    slPct: 40, lotsPerAccount: 2, status: "RUNNING", pnlToday: 38200, trades: 18, winRate: 72,
  },
  {
    id: "s2", name: "BankNifty PE Scalp", index: "BANKNIFTY", optionType: "PE",
    strike: "ATM-1", expiry: "Weekly", entryPremium: 120, targetPct: 60,
    slPct: 35, lotsPerAccount: 1, status: "RUNNING", pnlToday: 22500, trades: 12, winRate: 67,
  },
  {
    id: "s3", name: "Sensex Breakout CE", index: "SENSEX", optionType: "CE",
    strike: "ATM", expiry: "Weekly", entryPremium: 95, targetPct: 55,
    slPct: 38, lotsPerAccount: 1, status: "RUNNING", pnlToday: 41800, trades: 22, winRate: 77,
  },
  {
    id: "s4", name: "Nifty Straddle Buy", index: "NIFTY", optionType: "BOTH",
    strike: "ATM", expiry: "Weekly", entryPremium: 200, targetPct: 40,
    slPct: 30, lotsPerAccount: 1, status: "PAUSED", pnlToday: -12400, trades: 6, winRate: 33,
  },
  {
    id: "s5", name: "Nifty ATM CE", index: "NIFTY", optionType: "CE",
    strike: "ATM", expiry: "Next Weekly", entryPremium: 110, targetPct: 45,
    slPct: 42, lotsPerAccount: 2, status: "RUNNING", pnlToday: 34250, trades: 15, winRate: 80,
  },
];

export const ACCOUNTS: Account[] = [
  { id: "a1", dhanId: "DH-00421", name: "Rajesh K", pnlToday: 5200, capitalDeployed: 48000, openPositions: 3, status: "ACTIVE", activeStrategies: ["s1", "s3"] },
  { id: "a2", dhanId: "DH-00422", name: "Anitha M", pnlToday: 4800, capitalDeployed: 42000, openPositions: 2, status: "ACTIVE", activeStrategies: ["s1", "s5"] },
  { id: "a3", dhanId: "DH-00423", name: "Suresh P", pnlToday: -1200, capitalDeployed: 35000, openPositions: 1, status: "ACTIVE", activeStrategies: ["s4"] },
  { id: "a4", dhanId: "DH-00424", name: "Kavitha R", pnlToday: 6100, capitalDeployed: 50000, openPositions: 3, status: "ACTIVE", activeStrategies: ["s1", "s2", "s5"] },
  { id: "a5", dhanId: "DH-00425", name: "Mohan T", pnlToday: 3400, capitalDeployed: 30000, openPositions: 0, status: "IDLE", activeStrategies: [] },
  { id: "a6", dhanId: "DH-00426", name: "Priya S", pnlToday: 5900, capitalDeployed: 45000, openPositions: 2, status: "ACTIVE", activeStrategies: ["s3", "s5"] },
  { id: "a7", dhanId: "DH-00427", name: "Vijay N", pnlToday: -800, capitalDeployed: 28000, openPositions: 1, status: "ACTIVE", activeStrategies: ["s2"] },
  { id: "a8", dhanId: "DH-00428", name: "Deepa L", pnlToday: 7200, capitalDeployed: 52000, openPositions: 4, status: "ACTIVE", activeStrategies: ["s1", "s2", "s3", "s5"] },
  { id: "a9", dhanId: "DH-00429", name: "Kumar A", pnlToday: 4100, capitalDeployed: 38000, openPositions: 0, status: "IDLE", activeStrategies: [] },
  { id: "a10", dhanId: "DH-00430", name: "Lakshmi B", pnlToday: 2700, capitalDeployed: 25000, openPositions: 1, status: "ACTIVE", activeStrategies: ["s1"] },
  { id: "a11", dhanId: "DH-00431", name: "Arjun V", pnlToday: 5500, capitalDeployed: 44000, openPositions: 2, status: "ACTIVE", activeStrategies: ["s3", "s5"] },
  { id: "a12", dhanId: "DH-00432", name: "Meena C", pnlToday: -2100, capitalDeployed: 32000, openPositions: 1, status: "ACTIVE", activeStrategies: ["s4"] },
  { id: "a13", dhanId: "DH-00433", name: "Ravi D", pnlToday: 3800, capitalDeployed: 36000, openPositions: 0, status: "IDLE", activeStrategies: [] },
  { id: "a14", dhanId: "DH-00434", name: "Saranya E", pnlToday: 6400, capitalDeployed: 48000, openPositions: 3, status: "ACTIVE", activeStrategies: ["s1", "s3", "s5"] },
  { id: "a15", dhanId: "DH-00435", name: "Bharath F", pnlToday: 4600, capitalDeployed: 40000, openPositions: 2, status: "ACTIVE", activeStrategies: ["s2", "s5"] },
  { id: "a16", dhanId: "DH-00436", name: "Uma G", pnlToday: 3100, capitalDeployed: 29000, openPositions: 1, status: "ACTIVE", activeStrategies: ["s1"] },
  { id: "a17", dhanId: "DH-00437", name: "Dinesh H", pnlToday: 5700, capitalDeployed: 46000, openPositions: 2, status: "ACTIVE", activeStrategies: ["s3", "s5"] },
  { id: "a18", dhanId: "DH-00438", name: "Nisha I", pnlToday: -500, capitalDeployed: 22000, openPositions: 1, status: "IDLE", activeStrategies: ["s2"] },
  { id: "a19", dhanId: "DH-00439", name: "Sakthi J", pnlToday: 8200, capitalDeployed: 55000, openPositions: 3, status: "ACTIVE", activeStrategies: ["s1", "s2", "s3"] },
  { id: "a20", dhanId: "DH-00440", name: "Rani K", pnlToday: 3900, capitalDeployed: 34000, openPositions: 2, status: "ACTIVE", activeStrategies: ["s1", "s5"] },
];

export const ACTIVITY_LOGS: ActivityLog[] = [
  { id: "l1", time: "14:32:10", message: "Target hit 50% — position squared off", accountId: "a1", accountName: "Rajesh K", type: "SUCCESS", strategy: "Nifty CE Momentum" },
  { id: "l2", time: "14:28:45", message: "Entry order placed at ₹118 premium", accountId: "a6", accountName: "Priya S", type: "INFO", strategy: "BankNifty PE Scalp" },
  { id: "l3", time: "14:15:02", message: "ATM CE entry triggered at spot 22,468", accountId: "a19", accountName: "Sakthi J", type: "INFO", strategy: "Sensex Breakout CE" },
  { id: "l4", time: "13:55:18", message: "Stop loss hit — exited at 40% loss", accountId: "a3", accountName: "Suresh P", type: "ERROR", strategy: "Nifty Straddle Buy" },
  { id: "l5", time: "13:40:30", message: "Strategy deployed to 20 accounts", accountId: "ALL", accountName: "ALL", type: "SUCCESS", strategy: "Nifty ATM CE" },
  { id: "l6", time: "13:22:11", message: "API rate limit warning — throttling", accountId: "SYSTEM", accountName: "SYSTEM", type: "WARNING" },
  { id: "l7", time: "13:10:45", message: "Target hit 60% — partial exit (50%)", accountId: "a8", accountName: "Deepa L", type: "SUCCESS", strategy: "BankNifty PE Scalp" },
  { id: "l8", time: "12:58:30", message: "Re-entry blocked — max 1 re-entry used", accountId: "a12", accountName: "Meena C", type: "WARNING", strategy: "Nifty Straddle Buy" },
  { id: "l9", time: "09:15:01", message: "All 20 accounts authenticated via Dhan API", accountId: "SYSTEM", accountName: "SYSTEM", type: "SUCCESS" },
];

export const PNL_CHART_DATA: ChartDataPoint[] = [
  { time: "09:15", pnl: 0 },
  { time: "09:30", pnl: 12000 },
  { time: "09:45", pnl: 8500 },
  { time: "10:00", pnl: 22000 },
  { time: "10:30", pnl: 35000 },
  { time: "11:00", pnl: 28000 },
  { time: "11:30", pnl: 48000 },
  { time: "12:00", pnl: 55000 },
  { time: "12:30", pnl: 62000 },
  { time: "13:00", pnl: 58000 },
  { time: "13:30", pnl: 75000 },
  { time: "14:00", pnl: 98000 },
  { time: "14:30", pnl: 124350 },
];
