import { Timestamp } from "firebase/firestore";

// ── Accounts ──────────────────────────────────────────────────────────────────
export type AccountStatus = "ACTIVE" | "IDLE" | "ERROR";
export type AccountGroup  = "A" | "B" | "C" | "NONE";

export interface FirestoreAccount {
  id:           string;        // Firestore doc ID
  name:         string;        // Account holder name
  dhanId:       string;        // Dhan client ID e.g. "DH-00421"
  accessToken:  string;        // AES-256 encrypted Dhan access token
  group:        AccountGroup;
  status:       AccountStatus;
  createdAt:    Timestamp;
  updatedAt:    Timestamp;
}

// Runtime shape used in UI (token stripped, live data merged in)
export interface AccountUI extends Omit<FirestoreAccount, "accessToken"> {
  pnlToday:        number;
  capitalDeployed: number;
  openPositions:   number;
  activeStrategies: string[];  // strategy doc IDs
}

// ── Strategies ────────────────────────────────────────────────────────────────
export type Index            = "NIFTY" | "BANKNIFTY" | "SENSEX";
export type OptionType       = "CE" | "PE" | "BOTH";
export type StrategyStatus   = "RUNNING" | "PAUSED" | "STOPPED" | "WAITING";
export type TradeDirection   = "BUY" | "SELL";
export type StrategyCategory = "DIRECTIONAL" | "SPREAD" | "STRADDLE" | "STRANGLE" | "CUSTOM";

export interface FirestoreStrategy {
  id:              string;
  name:            string;
  direction:       TradeDirection;    // BUY or SELL
  category:        StrategyCategory;  // strategy type label
  index:           Index;
  optionType:      OptionType;
  strike:          string;            // "ATM" | "ATM+1" | "ATM-1" etc.
  expiry:          string;            // "Weekly" | "Monthly" | "Next Monthly"
  entryPremium:    number;
  targetPct:       number;
  slPct:           number;
  lotsPerAccount:  number;
  trailingSlPct:   number;            // 0 = disabled
  reEntryAllowed:  "NONE" | "ONCE" | "TWICE";
  status:          StrategyStatus;
  createdAt:       Timestamp;
  updatedAt:       Timestamp;
}

// Runtime shape with today's performance (merged from Dhan API)
export interface StrategyUI extends FirestoreStrategy {
  pnlToday: number;
  trades:   number;
  winRate:  number;
}

// ── Deployments ───────────────────────────────────────────────────────────────
export type DeploymentStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";

export interface RiskConfig {
  maxLossPerAccount:   number;
  maxProfitPerAccount: number;
  squareOffTime:       string;  // "15:15"
  lotMultiplier:       number;
  maxCapitalPerAccount: number;
  trailingSlPct:       number;
  reEntryAllowed:      "NONE" | "ONCE" | "TWICE";
}

export interface FirestoreDeployment {
  id:           string;
  strategyId:   string;
  accountIds:   string[];
  deployedAt:   Timestamp;
  status:       DeploymentStatus;
  riskConfig:   RiskConfig;
  deployedBy:   string;         // Firebase Auth UID
}

// ── User Settings ─────────────────────────────────────────────────────────────
export interface UserSettings {
  // Trading defaults
  defaultIndex:           Index;
  defaultOptionType:      "CE" | "PE";
  defaultExpiry:          "WEEK" | "MONTH";
  defaultStrike:          string;
  defaultLots:            number;
  intradaySquareOffTime:  string;   // "15:10"

  // Risk controls
  maxDailyLoss:           number;
  maxDailyProfit:         number;
  autoSquareOff:          boolean;
  maxOpenPositions:       number;

  // Account group labels
  groupALabel:            string;
  groupBLabel:            string;
  groupCLabel:            string;

  // Notifications
  notifyTradeEntry:       boolean;
  notifyTradeExit:        boolean;
  notifyErrors:           boolean;
  notifyDailyReport:      boolean;

  updatedAt?: Timestamp;
}

export const DEFAULT_USER_SETTINGS: Omit<UserSettings, "updatedAt"> = {
  defaultIndex:           "NIFTY",
  defaultOptionType:      "CE",
  defaultExpiry:          "WEEK",
  defaultStrike:          "ATM",
  defaultLots:            1,
  intradaySquareOffTime:  "15:10",
  maxDailyLoss:           10000,
  maxDailyProfit:         20000,
  autoSquareOff:          true,
  maxOpenPositions:       5,
  groupALabel:            "Group A",
  groupBLabel:            "Group B",
  groupCLabel:            "Group C",
  notifyTradeEntry:       true,
  notifyTradeExit:        true,
  notifyErrors:           true,
  notifyDailyReport:      false,
};

// ── Notifications ─────────────────────────────────────────────────────────────
export type NotificationType = "TRADE" | "SIGNAL" | "RISK" | "ERROR" | "SYSTEM";

export interface FirestoreNotification {
  id:           string;
  type:         NotificationType;
  title:        string;
  message:      string;
  read:         boolean;
  accountId?:   string;
  accountName?: string;
  strategyId?:  string;
  strategy?:    string;
  data?:        Record<string, number | string>;  // e.g. { pnl: 1250, strike: "ATM" }
  timestamp:    Timestamp;
}

// ── Alert Preferences ────────────────────────────────────────────────────────

export interface AlertPreferences {
  // Telegram
  telegramEnabled:     boolean;
  telegramChatId:      string;     // user's chat ID from the bot
  telegramBotToken:    string;     // bot token (stored encrypted or in env)

  // WhatsApp (via Twilio or direct API)
  whatsappEnabled:     boolean;
  whatsappNumber:      string;     // e.g. "+919876543210"

  // What to alert
  alertTradeEntry:     boolean;
  alertTradeExit:      boolean;
  alertPnlTarget:      boolean;
  alertPnlStopLoss:    boolean;
  alertKillSwitch:     boolean;
  alertDailyReport:    boolean;
  alertPriceBreakout:  boolean;
  alertOISpike:        boolean;
  alertIVSurge:        boolean;
  alertExpiryReminder: boolean;

  // Thresholds
  pnlTargetAmount:     number;     // e.g. 5000 (₹)
  pnlStopLossAmount:   number;     // e.g. -3000 (₹)
  priceAlertStrike:    string;     // e.g. "NIFTY 22500"
  priceAlertDirection: "above" | "below";
  priceAlertValue:     number;

  updatedAt?:          Timestamp;
}

export const DEFAULT_ALERT_PREFS: Omit<AlertPreferences, "updatedAt"> = {
  telegramEnabled:     false,
  telegramChatId:      "",
  telegramBotToken:    "",
  whatsappEnabled:     false,
  whatsappNumber:      "",
  alertTradeEntry:     true,
  alertTradeExit:      true,
  alertPnlTarget:      true,
  alertPnlStopLoss:    true,
  alertKillSwitch:     true,
  alertDailyReport:    false,
  alertPriceBreakout:  false,
  alertOISpike:        false,
  alertIVSurge:        false,
  alertExpiryReminder: true,
  pnlTargetAmount:     5000,
  pnlStopLossAmount:   -3000,
  priceAlertStrike:    "",
  priceAlertDirection: "above",
  priceAlertValue:     0,
};

// ── Subscriptions ─────────────────────────────────────────────────────────────

export type SubscriptionPlan   = "starter" | "professional" | "enterprise";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "expired";

export interface Subscription {
  userId:                  string;
  plan:                    SubscriptionPlan;
  status:                  SubscriptionStatus;
  role:                    "admin" | "member";
  // Razorpay references
  razorpaySubscriptionId:  string | null;
  razorpayCustomerId:      string | null;
  razorpayPlanId:          string | null;
  // Period
  currentPeriodStart:      Timestamp | null;
  currentPeriodEnd:        Timestamp | null;
  trialStart:              Timestamp | null;
  trialEnd:                Timestamp | null;
  // Flags
  cancelAtPeriodEnd:       boolean;
  createdAt:               Timestamp;
  updatedAt:               Timestamp;
}

export interface PaymentRecord {
  id:                      string;
  userId:                  string;
  amount:                  number;          // in ₹ (not paise)
  currency:                "INR";
  status:                  "captured" | "failed" | "refunded";
  plan:                    SubscriptionPlan;
  description:             string;
  razorpayPaymentId:       string;
  razorpayOrderId:         string;
  razorpaySubscriptionId:  string | null;
  createdAt:               Timestamp;
}

export interface PlanLimit {
  maxAccounts:       number;   // -1 = unlimited
  maxStrategies:     number;   // -1 = unlimited
  backtesting:       boolean;
  advancedAnalytics: boolean;
  killSwitch:        boolean;
  support:           "community" | "priority" | "dedicated";
  whiteLabel:        boolean;
}

export const PLAN_LIMITS: Record<SubscriptionPlan, PlanLimit> = {
  starter: {
    maxAccounts:       2,
    maxStrategies:     5,
    backtesting:       false,
    advancedAnalytics: false,
    killSwitch:        false,
    support:           "community",
    whiteLabel:        false,
  },
  professional: {
    maxAccounts:       10,
    maxStrategies:     15,
    backtesting:       true,
    advancedAnalytics: true,
    killSwitch:        true,
    support:           "priority",
    whiteLabel:        false,
  },
  enterprise: {
    maxAccounts:       -1,     // unlimited
    maxStrategies:     -1,     // unlimited
    backtesting:       true,
    advancedAnalytics: true,
    killSwitch:        true,
    support:           "dedicated",
    whiteLabel:        true,
  },
};

export const PLAN_PRICE_INR: Record<SubscriptionPlan, number> = {
  starter:      2999,
  professional: 14999,
  enterprise:   0,  // custom / contact sales
};

// ── Trade Logs ────────────────────────────────────────────────────────────────
export type LogType = "SUCCESS" | "ERROR" | "INFO" | "WARNING";

export interface FirestoreTradeLog {
  id:          string;
  accountId:   string;
  accountName: string;
  strategyId?: string;
  strategy?:   string;
  type:        LogType;
  message:     string;
  timestamp:   Timestamp;
}

// ── Trade Journal ────────────────────────────────────────────────────────────

export type JournalSentiment = "bullish" | "bearish" | "neutral";
export type JournalOutcome   = "win" | "loss" | "breakeven" | "open";

export interface JournalEntry {
  id:            string;
  userId:        string;
  date:          string;        // YYYY-MM-DD
  index:         string;        // NIFTY, BANKNIFTY, SENSEX, or custom
  instrument:    string;        // e.g. "NIFTY 22500 CE"
  direction:     "BUY" | "SELL";
  lots:          number;
  entryPrice:    number;
  exitPrice:     number | null;
  pnl:           number | null; // realized P&L in ₹
  outcome:       JournalOutcome;
  strategy:      string;        // strategy name or tag
  sentiment:     JournalSentiment;
  setupReason:   string;        // why you entered
  exitReason:    string;        // why you exited
  mistakes:      string;        // what went wrong
  lessons:       string;        // what you learned
  rating:        number;        // 1-5 self-rating
  tags:          string[];      // custom tags
  screenshots:   string[];      // URLs (optional)
  notes:         string;        // free-form
  createdAt:     Timestamp;
  updatedAt:     Timestamp;
}

// ── Referral System ──────────────────────────────────────────────────────────

export type RewardType   = "credit" | "commission" | "free_days" | "discount";
export type RewardStatus = "pending" | "credited" | "expired" | "rejected";

export interface ReferralCode {
  id:              string;
  userId:          string;         // who owns this referral code
  code:            string;         // unique code like "THIRAN-GOWTHAM"
  totalReferred:   number;         // how many people signed up
  totalPaidSignups:number;         // how many converted to paid
  totalEarnings:   number;         // ₹ earned from commissions
  isActive:        boolean;
  createdAt:       Timestamp;
}

export interface Referral {
  id:              string;
  referrerUserId:  string;         // who referred
  referredUserId:  string;         // who signed up
  referredEmail:   string;
  referralCode:    string;
  signedUpAt:      Timestamp;
  convertedAt:     Timestamp | null; // when they paid
  plan:            string | null;    // which plan they subscribed to
  status:          "signed_up" | "converted" | "churned";
}

export interface ReferralReward {
  id:              string;
  userId:          string;         // who earns the reward
  referralId:      string;         // which referral triggered it
  type:            RewardType;
  amount:          number;         // ₹ or days
  description:     string;
  status:          RewardStatus;
  createdAt:       Timestamp;
  creditedAt:      Timestamp | null;
}

export const REFERRAL_CONFIG = {
  // Reward for each successful paid signup
  signupReward:     500,           // ₹500 credit per paid signup
  // Commission on first payment
  commissionPct:    10,            // 10% of first month's payment
  // Free days for referrer
  freeDaysPerRef:   7,             // 7 free days per referral
  // Minimum payout
  minPayout:        1000,          // ₹1000 minimum to withdraw
};

// ── Paper Trading ────────────────────────────────────────────────────────────

export type PaperOrderStatus   = "PENDING" | "EXECUTED" | "CANCELLED" | "REJECTED";
export type PaperOrderType     = "MARKET" | "LIMIT" | "STOP_LOSS" | "STOP_LOSS_MARKET";
export type PaperPositionType  = "LONG" | "SHORT" | "CLOSED";
export type PaperProductType   = "INTRADAY" | "POSITIONAL";

export interface PaperAccount {
  id:               string;
  userId:           string;
  name:             string;              // "My Paper Account"
  initialCapital:   number;              // Starting balance (e.g. ₹10,00,000)
  currentBalance:   number;              // Available cash
  usedMargin:       number;              // Locked in open positions
  totalPnl:         number;              // All-time realized P&L
  todayPnl:         number;              // Today's P&L
  totalTrades:      number;
  winTrades:        number;
  lossTrades:       number;
  isActive:         boolean;
  createdAt:        Timestamp;
}

export interface PaperOrder {
  id:               string;
  userId:           string;
  accountId:        string;              // Paper account ID
  instrument:       string;              // "NIFTY 22500 CE"
  securityId:       string;
  exchangeSegment:  string;              // "NSE_FNO", "NSE_EQ"
  transactionType:  "BUY" | "SELL";
  orderType:        PaperOrderType;
  productType:      PaperProductType;
  quantity:         number;              // In lots (auto-multiplied by lot size)
  lotSize:          number;
  price:            number;              // Limit price (0 for market)
  triggerPrice:     number;              // For stop-loss orders
  filledPrice:      number;              // Actual fill price (LTP at execution)
  filledQty:        number;
  status:           PaperOrderStatus;
  // Simulated charges
  brokerage:        number;              // ₹20 per order
  stt:              number;
  exchangeCharges:  number;
  gst:              number;
  stampDuty:        number;
  totalCharges:     number;
  // Meta
  notes:            string;
  createdAt:        Timestamp;
  executedAt:       Timestamp | null;
}

export interface PaperPosition {
  id:               string;
  userId:           string;
  accountId:        string;
  instrument:       string;
  securityId:       string;
  exchangeSegment:  string;
  positionType:     PaperPositionType;
  productType:      PaperProductType;
  quantity:         number;              // Net qty (positive=long, negative=short)
  lotSize:          number;
  avgEntryPrice:    number;              // Weighted avg entry
  currentPrice:     number;              // Last known LTP
  unrealizedPnl:    number;              // (currentPrice - avgEntry) × qty
  realizedPnl:      number;              // Booked from partial exits
  totalCharges:     number;
  // Option details
  index:            string;              // NIFTY, BANKNIFTY, SENSEX
  strike:           number;
  optionType:       "CE" | "PE" | null;
  expiryDate:       string;
  openedAt:         Timestamp;
  closedAt:         Timestamp | null;
}

export interface PaperDayStats {
  date:             string;              // YYYY-MM-DD
  pnl:              number;
  charges:          number;
  netPnl:           number;
  trades:           number;
  wins:             number;
  losses:           number;
}

export const PAPER_CHARGES = {
  brokerage:        20,                  // ₹20 per executed order
  sttBuyPct:        0,                   // No STT on option buy
  sttSellPct:       0.0625,              // 0.0625% on option sell
  exchangePct:      0.0495,              // 0.0495% exchange charges
  gstPct:           18,                  // 18% GST on brokerage + exchange
  stampDutyBuyPct:  0.003,               // 0.003% stamp duty on buy
};

export const DEFAULT_PAPER_CAPITAL = 1000000; // ₹10,00,000

// ── Telegram Channels & Trade Calls ──────────────────────────────────────────

export type CallSegment  = "options" | "futures" | "equity";
export type CallType     = "intraday" | "btst" | "swing" | "positional" | "investment";
export type CallStatus   = "active" | "target_hit" | "sl_hit" | "partial" | "closed" | "cancelled";

export interface TelegramChannel {
  id:            string;
  userId:        string;
  name:          string;          // e.g. "Intraday Options"
  chatId:        string;          // Telegram chat/channel/group ID
  botToken:      string;          // bot token for this channel
  segments:      CallSegment[];   // what segments this channel handles
  callTypes:     CallType[];      // what call types this channel handles
  isDefault:     boolean;         // if true, calls without specific channel go here
  enabled:       boolean;
  description:   string;
  memberCount:   number;
  createdAt:     Timestamp;
}

export interface TradeCall {
  id:            string;
  userId:        string;
  channelId:     string;          // which channel this was posted to
  channelName:   string;
  telegramMsgId: number | null;   // Telegram message ID (for edits/updates)

  // Trade details
  segment:       CallSegment;
  callType:      CallType;
  instrument:    string;          // "NIFTY 22500 CE", "RELIANCE", "NIFTY FUT"
  direction:     "BUY" | "SELL";
  entryPrice:    number;
  entryRangeHigh:number | null;   // e.g. "Buy between 180-185"

  // Targets & SL
  targets:       number[];        // [target1, target2, target3]
  stopLoss:      number;
  trailingSL:    boolean;

  // Status tracking
  status:        CallStatus;
  currentPrice:  number | null;
  targetsHit:    number[];        // which targets were hit
  exitPrice:     number | null;
  exitReason:    string;
  pnlPercent:    number | null;

  // Meta
  rationale:     string;          // why this call
  riskReward:    string;
  validity:      string;          // "Today", "1-2 days", "1-2 weeks", etc.
  notes:         string;

  postedAt:      Timestamp;
  updatedAt:     Timestamp;
  closedAt:      Timestamp | null;
}

export type MemberSubPlan   = "monthly" | "3months" | "6months" | "yearly" | "lifetime" | "free_trial";
export type MemberSubStatus = "active" | "expired" | "grace_period";

export interface ChannelMember {
  id:              string;
  channelId:       string;
  userId:          string;         // admin who added this member

  // Telegram info
  telegramId:      string;         // Telegram user ID
  displayName:     string;
  username:        string;         // @username
  phone:           string;

  // Subscription
  plan:            MemberSubPlan;
  amount:          number;         // ₹ paid
  startDate:       string;         // YYYY-MM-DD
  endDate:         string;         // YYYY-MM-DD
  subStatus:       MemberSubStatus;
  autoRemind:      boolean;        // send expiry reminder automatically

  // Meta
  notes:           string;
  addedAt:         Timestamp;
  lastRemindedAt:  Timestamp | null;
}