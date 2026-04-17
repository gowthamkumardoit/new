import {
  collection, doc, getDocs, getDoc, addDoc, updateDoc, setDoc,
  deleteDoc, onSnapshot, query, orderBy, limit,
  serverTimestamp, Timestamp, where,
  type Unsubscribe, type DocumentSnapshot,
} from "firebase/firestore";
import { db } from "./firebase";
import { encryptToken, decryptToken } from "./crypto";
import type {
  FirestoreAccount, FirestoreStrategy, FirestoreDeployment,
  FirestoreTradeLog, AccountUI, StrategyUI, RiskConfig,
  AccountStatus, AccountGroup, Index, OptionType, StrategyStatus,
  TradeDirection, StrategyCategory, UserSettings, FirestoreNotification,
  NotificationType, Subscription, SubscriptionPlan, PaymentRecord,
  AlertPreferences, JournalEntry, TelegramChannel, TradeCall, ChannelMember,
  ReferralCode, Referral, ReferralReward,
  PaperAccount, PaperOrder, PaperPosition,
} from "./types";
import { DEFAULT_USER_SETTINGS, DEFAULT_ALERT_PREFS } from "./types";

// ── Collection refs ───────────────────────────────────────────────────────────
const accountsCol    = collection(db, "accounts");
const strategiesCol  = collection(db, "strategies");
const deploymentsCol = collection(db, "deployments");
const tradeLogsCol   = collection(db, "trade_logs");

// ─────────────────────────────────────────────────────────────────────────────
// ACCOUNTS
// ─────────────────────────────────────────────────────────────────────────────

/** Add a new account — token is encrypted before writing */
export async function addAccount(data: {
  name: string;
  dhanId: string;
  accessToken: string;
  group: AccountGroup;
}): Promise<string> {
  const ref = await addDoc(accountsCol, {
    name:        data.name,
    dhanId:      data.dhanId,
    accessToken: encryptToken(data.accessToken),
    group:       data.group,
    status:      "IDLE" as AccountStatus,
    createdAt:   serverTimestamp(),
    updatedAt:   serverTimestamp(),
  });
  return ref.id;
}

/** Fetch a single account by ID (no access token in result) */
export async function getAccountById(
  id: string
): Promise<Omit<FirestoreAccount, "accessToken"> | null> {
  const snap = await getDoc(doc(db, "accounts", id));
  if (!snap.exists()) return null;
  const { accessToken: _omit, id: _id, ...rest } = snap.data() as FirestoreAccount;
  return { id: snap.id, ...rest };
}

/** Fetch the raw encrypted token for an account (client must be authenticated) */
export async function getEncryptedToken(id: string): Promise<string> {
  const snap = await getDoc(doc(db, "accounts", id));
  if (!snap.exists()) throw new Error("Account not found");
  return snap.data().accessToken as string;
}

/** Fetch all accounts (tokens decrypted for server-side use only) */
export async function getAccounts(): Promise<FirestoreAccount[]> {
  const snap = await getDocs(query(accountsCol, orderBy("createdAt", "asc")));
  return snap.docs.map(d => ({
    id: d.id,
    ...d.data(),
    accessToken: decryptToken(d.data().accessToken as string),
  } as FirestoreAccount));
}

/** Real-time listener for accounts (token NOT decrypted — safe for UI) */
export function subscribeAccounts(
  cb: (accounts: Omit<FirestoreAccount, "accessToken">[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(accountsCol, orderBy("createdAt", "asc")),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as FirestoreAccount))),
    onError
  );
}

/** Update account status */
export async function updateAccountStatus(id: string, status: AccountStatus) {
  await updateDoc(doc(db, "accounts", id), { status, updatedAt: serverTimestamp() });
}

/** Update account's access token (re-encrypted) */
export async function updateAccountToken(id: string, newToken: string) {
  await updateDoc(doc(db, "accounts", id), {
    accessToken: encryptToken(newToken),
    updatedAt: serverTimestamp(),
  });
}

/** Delete an account */
export async function deleteAccount(id: string) {
  await deleteDoc(doc(db, "accounts", id));
}

/** Get decrypted token for a single account (for server-side Dhan API calls) */
export async function getDecryptedToken(accountId: string): Promise<string> {
  const snap = await getDoc(doc(db, "accounts", accountId));
  if (!snap.exists()) throw new Error("Account not found");
  return decryptToken(snap.data().accessToken as string);
}

// ─────────────────────────────────────────────────────────────────────────────
// STRATEGIES
// ─────────────────────────────────────────────────────────────────────────────

export async function addStrategy(data: {
  name:            string;
  direction:       TradeDirection;
  category:        StrategyCategory;
  index:           Index;
  optionType:      OptionType;
  strike:          string;
  expiry:          string;
  entryPremium:    number;
  targetPct:       number;
  slPct:           number;
  lotsPerAccount:  number;
  trailingSlPct:   number;
  reEntryAllowed:  "NONE" | "ONCE" | "TWICE";
}): Promise<string> {
  const ref = await addDoc(strategiesCol, {
    ...data,
    status:    "WAITING" as StrategyStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getStrategies(): Promise<FirestoreStrategy[]> {
  const snap = await getDocs(query(strategiesCol, orderBy("createdAt", "asc")));
  return snap.docs.map(d => ({ id: d.id, ...d.data() } as FirestoreStrategy));
}

export function subscribeStrategies(
  cb: (strategies: FirestoreStrategy[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(strategiesCol, orderBy("createdAt", "asc")),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as FirestoreStrategy))),
    onError
  );
}

export async function updateStrategyStatus(id: string, status: StrategyStatus) {
  await updateDoc(doc(db, "strategies", id), { status, updatedAt: serverTimestamp() });
}

export async function updateStrategy(id: string, data: Partial<FirestoreStrategy>) {
  await updateDoc(doc(db, "strategies", id), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteStrategy(id: string) {
  await deleteDoc(doc(db, "strategies", id));
}

// ─────────────────────────────────────────────────────────────────────────────
// DEPLOYMENTS
// ─────────────────────────────────────────────────────────────────────────────

export async function createDeployment(data: {
  strategyId: string;
  accountIds: string[];
  riskConfig: RiskConfig;
  deployedBy: string;
}): Promise<string> {
  const ref = await addDoc(deploymentsCol, {
    ...data,
    status:     "PENDING",
    deployedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateDeploymentStatus(
  id: string,
  status: FirestoreDeployment["status"]
) {
  await updateDoc(doc(db, "deployments", id), { status });
}

export function subscribeDeployments(
  cb: (deps: FirestoreDeployment[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(deploymentsCol, orderBy("deployedAt", "desc"), limit(20)),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as FirestoreDeployment))),
    onError
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TRADE LOGS
// ─────────────────────────────────────────────────────────────────────────────

export async function addTradeLog(data: {
  accountId: string; accountName: string;
  strategyId?: string; strategy?: string;
  type: FirestoreTradeLog["type"]; message: string;
}): Promise<string> {
  const ref = await addDoc(tradeLogsCol, {
    ...data,
    timestamp: serverTimestamp(),
  });
  return ref.id;
}

/** Real-time listener — latest N logs (default 50, pass higher for logs page) */
export function subscribeTradeLogs(
  cb: (logs: FirestoreTradeLog[]) => void,
  onError?: (err: Error) => void,
  limitCount = 50
): Unsubscribe {
  return onSnapshot(
    query(tradeLogsCol, orderBy("timestamp", "desc"), limit(limitCount)),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as FirestoreTradeLog))),
    onError
  );
}

/** Logs for a specific account */
export function subscribeAccountLogs(
  accountId: string,
  cb: (logs: FirestoreTradeLog[]) => void
): Unsubscribe {
  return onSnapshot(
    query(
      tradeLogsCol,
      where("accountId", "==", accountId),
      orderBy("timestamp", "desc"),
      limit(20)
    ),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as FirestoreTradeLog)))
  );
}

/** Delete all trade logs (returns count deleted) */
export async function clearAllTradeLogs(): Promise<number> {
  const snap = await getDocs(tradeLogsCol);
  await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  return snap.size;
}

// ─────────────────────────────────────────────────────────────────────────────
// USER SETTINGS  (single document: settings/global)
// ─────────────────────────────────────────────────────────────────────────────

const SETTINGS_DOC = doc(db, "settings", "global");

export async function getUserSettings(): Promise<UserSettings> {
  const snap = await getDoc(SETTINGS_DOC);
  if (!snap.exists()) return { ...DEFAULT_USER_SETTINGS };
  return { ...DEFAULT_USER_SETTINGS, ...snap.data() } as UserSettings;
}

export async function saveUserSettings(
  s: Omit<UserSettings, "updatedAt">
): Promise<void> {
  await updateDoc(SETTINGS_DOC, { ...s, updatedAt: serverTimestamp() }).catch(async () => {
    // doc doesn't exist yet — create it
    const { setDoc } = await import("firebase/firestore");
    await setDoc(SETTINGS_DOC, { ...s, updatedAt: serverTimestamp() });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// NOTIFICATIONS
// ─────────────────────────────────────────────────────────────────────────────

const notificationsCol = collection(db, "notifications");

export async function addNotification(data: {
  type:          NotificationType;
  title:         string;
  message:       string;
  accountId?:    string;
  accountName?:  string;
  strategyId?:   string;
  strategy?:     string;
  data?:         Record<string, number | string>;
}): Promise<string> {
  const ref = await addDoc(notificationsCol, {
    ...data,
    read:      false,
    timestamp: serverTimestamp(),
  });
  return ref.id;
}

export function subscribeNotifications(
  cb:           (notifications: FirestoreNotification[]) => void,
  onError?:     (err: Error) => void,
  limitCount =  50,
): Unsubscribe {
  return onSnapshot(
    query(notificationsCol, orderBy("timestamp", "desc"), limit(limitCount)),
    snap => cb(snap.docs.map(d => ({ id: d.id, ...d.data() } as FirestoreNotification))),
    onError,
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  await updateDoc(doc(db, "notifications", id), { read: true });
}

export async function markAllNotificationsRead(): Promise<void> {
  const snap = await getDocs(
    query(notificationsCol, where("read", "==", false))
  );
  await Promise.all(snap.docs.map(d => updateDoc(d.ref, { read: true })));
}

export async function deleteNotification(id: string): Promise<void> {
  await deleteDoc(doc(db, "notifications", id));
}

export async function clearReadNotifications(): Promise<number> {
  const snap = await getDocs(
    query(notificationsCol, where("read", "==", true))
  );
  await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  return snap.size;
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBSCRIPTIONS
// ─────────────────────────────────────────────────────────────────────────────

function subscriptionDoc(userId: string) {
  return doc(db, "subscriptions", userId);
}

/** Get a user's subscription. Returns null if none exists yet. */
export async function getSubscription(userId: string): Promise<Subscription | null> {
  const snap = await getDoc(subscriptionDoc(userId));
  if (!snap.exists()) return null;
  return { ...snap.data(), userId } as Subscription;
}

/** Create or fully replace a subscription document (used by webhook). */
export async function setSubscription(
  userId: string,
  data: Omit<Subscription, "userId" | "createdAt" | "updatedAt">,
): Promise<void> {
  const ref = subscriptionDoc(userId);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, { ...data, updatedAt: serverTimestamp() });
  } else {
    await setDoc(ref, {
      ...data,
      userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

/** Partial update — used after payment verification or cancellation. */
export async function updateSubscription(
  userId: string,
  patch: Partial<Omit<Subscription, "userId" | "createdAt">>,
): Promise<void> {
  await updateDoc(subscriptionDoc(userId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

/** Fetch all subscriptions (admin use). */
export async function getAllSubscriptions(): Promise<Subscription[]> {
  const snap = await getDocs(
    query(collection(db, "subscriptions"), orderBy("createdAt", "desc"))
  );
  return snap.docs.map(d => ({ ...d.data(), userId: d.id } as Subscription));
}

/** Subscribe to subscription changes in real-time. */
export function subscribeToSubscription(
  userId: string,
  cb: (sub: Subscription | null) => void,
): Unsubscribe {
  return onSnapshot(subscriptionDoc(userId), (snap: DocumentSnapshot) => {
    if (!snap.exists()) { cb(null); return; }
    cb({ ...snap.data(), userId } as Subscription);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// PAYMENTS
// ─────────────────────────────────────────────────────────────────────────────

const paymentsCol = collection(db, "payments");

/** Add a payment record after successful charge. */
export async function addPaymentRecord(
  data: Omit<PaymentRecord, "id" | "createdAt">,
): Promise<string> {
  const ref = await addDoc(paymentsCol, {
    ...data,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

/** Get all payment records for a user, newest first. */
export async function getPaymentHistory(userId: string): Promise<PaymentRecord[]> {
  const snap = await getDocs(
    query(paymentsCol, where("userId", "==", userId), orderBy("createdAt", "desc"))
  );
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as PaymentRecord));
}

// ─────────────────────────────────────────────────────────────────────────────
// ALERT PREFERENCES
// ─────────────────────────────────────────────────────────────────────────────

function alertPrefsDoc(userId: string) {
  return doc(db, "alert_preferences", userId);
}

/** Get alert preferences for a user. Returns defaults if none set. */
export async function getAlertPreferences(userId: string): Promise<AlertPreferences> {
  const snap = await getDoc(alertPrefsDoc(userId));
  if (!snap.exists()) return { ...DEFAULT_ALERT_PREFS };
  return { ...DEFAULT_ALERT_PREFS, ...snap.data() } as AlertPreferences;
}

/** Save alert preferences (full replace). */
export async function saveAlertPreferences(userId: string, prefs: AlertPreferences): Promise<void> {
  await setDoc(alertPrefsDoc(userId), { ...prefs, updatedAt: serverTimestamp() });
}

/** Partial update alert preferences. */
export async function updateAlertPreferences(
  userId: string,
  patch: Partial<AlertPreferences>,
): Promise<void> {
  const ref = alertPrefsDoc(userId);
  const existing = await getDoc(ref);
  if (existing.exists()) {
    await updateDoc(ref, { ...patch, updatedAt: serverTimestamp() });
  } else {
    await setDoc(ref, { ...DEFAULT_ALERT_PREFS, ...patch, updatedAt: serverTimestamp() });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// TRADE JOURNAL
// ─────────────────────────────────────────────────────────────────────────────

const journalCol = collection(db, "journal_entries");

/** Add a new journal entry. */
export async function addJournalEntry(
  data: Omit<JournalEntry, "id" | "createdAt" | "updatedAt">,
): Promise<string> {
  const ref = await addDoc(journalCol, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/** Update an existing journal entry. */
export async function updateJournalEntry(
  entryId: string,
  patch: Partial<Omit<JournalEntry, "id" | "createdAt">>,
): Promise<void> {
  await updateDoc(doc(db, "journal_entries", entryId), {
    ...patch,
    updatedAt: serverTimestamp(),
  });
}

/** Delete a journal entry. */
export async function deleteJournalEntry(entryId: string): Promise<void> {
  await deleteDoc(doc(db, "journal_entries", entryId));
}

/** Get all journal entries for a user, newest first. */
export async function getJournalEntries(userId: string): Promise<JournalEntry[]> {
  const snap = await getDocs(
    query(journalCol, where("userId", "==", userId), orderBy("date", "desc"), limit(500))
  );
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as JournalEntry));
}

// ─────────────────────────────────────────────────────────────────────────────
// TELEGRAM CHANNELS & TRADE CALLS
// ─────────────────────────────────────────────────────────────────────────────

const channelsCol  = collection(db, "telegram_channels");
const tradeCallCol = collection(db, "trade_calls");

// ── Channels ─────────────────────────────────────────────────────────────────

export async function addChannel(data: Omit<TelegramChannel, "id" | "createdAt">): Promise<string> {
  const ref = await addDoc(channelsCol, { ...data, createdAt: serverTimestamp() });
  return ref.id;
}

export async function updateChannel(id: string, patch: Partial<TelegramChannel>): Promise<void> {
  await updateDoc(doc(db, "telegram_channels", id), patch);
}

export async function deleteChannel(id: string): Promise<void> {
  await deleteDoc(doc(db, "telegram_channels", id));
}

export async function getChannels(userId: string): Promise<TelegramChannel[]> {
  const snap = await getDocs(query(channelsCol, where("userId", "==", userId)));
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as TelegramChannel));
}

// ── Trade Calls ──────────────────────────────────────────────────────────────

export async function addTradeCall(data: Omit<TradeCall, "id" | "postedAt" | "updatedAt">): Promise<string> {
  const ref = await addDoc(tradeCallCol, { ...data, postedAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return ref.id;
}

export async function updateTradeCall(id: string, patch: Partial<TradeCall>): Promise<void> {
  await updateDoc(doc(db, "trade_calls", id), { ...patch, updatedAt: serverTimestamp() });
}

export async function getTradeCalls(userId: string): Promise<TradeCall[]> {
  const snap = await getDocs(
    query(tradeCallCol, where("userId", "==", userId), orderBy("postedAt", "desc"), limit(200))
  );
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as TradeCall));
}

// ── Channel Members ──────────────────────────────────────────────────────────

const membersCol = collection(db, "channel_members");

export async function addMember(data: Omit<ChannelMember, "id" | "addedAt">): Promise<string> {
  const ref = await addDoc(membersCol, { ...data, addedAt: serverTimestamp() });
  return ref.id;
}

export async function updateMember(id: string, patch: Partial<ChannelMember>): Promise<void> {
  await updateDoc(doc(db, "channel_members", id), patch);
}

export async function deleteMember(id: string): Promise<void> {
  await deleteDoc(doc(db, "channel_members", id));
}

export async function getMembers(channelId: string): Promise<ChannelMember[]> {
  const snap = await getDocs(
    query(membersCol, where("channelId", "==", channelId))
  );
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as ChannelMember));
}

export async function getAllMembers(userId: string): Promise<ChannelMember[]> {
  const snap = await getDocs(
    query(membersCol, where("userId", "==", userId))
  );
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as ChannelMember));
}

// ─────────────────────────────────────────────────────────────────────────────
// REFERRAL SYSTEM
// ─────────────────────────────────────────────────────────────────────────────

const referralCodesCol  = collection(db, "referral_codes");
const referralsCol      = collection(db, "referrals");
const referralRewardsCol = collection(db, "referral_rewards");

/** Get or create a referral code for a user */
export async function getOrCreateReferralCode(userId: string, displayName: string): Promise<ReferralCode> {
  const snap = await getDocs(query(referralCodesCol, where("userId", "==", userId), limit(1)));
  if (!snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data() } as ReferralCode;

  // Generate unique code
  const namePart = (displayName || "USER").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6);
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  const code = `THIRAN-${namePart}-${randomPart}`;

  const ref = await addDoc(referralCodesCol, {
    userId, code, totalReferred: 0, totalPaidSignups: 0,
    totalEarnings: 0, isActive: true, createdAt: serverTimestamp(),
  });
  return { id: ref.id, userId, code, totalReferred: 0, totalPaidSignups: 0, totalEarnings: 0, isActive: true, createdAt: null as unknown as import("firebase/firestore").Timestamp };
}

/** Record a new referral signup */
export async function recordReferral(referrerCode: string, referredUserId: string, referredEmail: string): Promise<string | null> {
  // Find the referral code
  const codeSnap = await getDocs(query(referralCodesCol, where("code", "==", referrerCode), limit(1)));
  if (codeSnap.empty) return null;

  const codeDoc = codeSnap.docs[0];
  const codeData = codeDoc.data();

  // Don't allow self-referral
  if (codeData.userId === referredUserId) return null;

  // Check if already referred
  const existingSnap = await getDocs(query(referralsCol, where("referredUserId", "==", referredUserId), limit(1)));
  if (!existingSnap.empty) return null;

  // Create referral record
  const ref = await addDoc(referralsCol, {
    referrerUserId: codeData.userId,
    referredUserId, referredEmail, referralCode: referrerCode,
    signedUpAt: serverTimestamp(), convertedAt: null, plan: null, status: "signed_up",
  });

  // Increment referral count
  await updateDoc(codeDoc.ref, { totalReferred: (codeData.totalReferred ?? 0) + 1 });

  return ref.id;
}

/** Mark a referral as converted (user paid) and create reward */
export async function convertReferral(referredUserId: string, plan: string, paymentAmount: number): Promise<void> {
  const snap = await getDocs(query(referralsCol, where("referredUserId", "==", referredUserId), where("status", "==", "signed_up"), limit(1)));
  if (snap.empty) return;

  const refDoc = snap.docs[0];
  const refData = refDoc.data();

  // Update referral status
  await updateDoc(refDoc.ref, { status: "converted", convertedAt: serverTimestamp(), plan });

  // Update referral code stats
  const codeSnap = await getDocs(query(referralCodesCol, where("code", "==", refData.referralCode), limit(1)));
  if (!codeSnap.empty) {
    const codeDoc = codeSnap.docs[0];
    const codeData = codeDoc.data();
    const commission = Math.round(paymentAmount * 0.10); // 10% commission
    await updateDoc(codeDoc.ref, {
      totalPaidSignups: (codeData.totalPaidSignups ?? 0) + 1,
      totalEarnings: (codeData.totalEarnings ?? 0) + commission,
    });

    // Create reward
    await addDoc(referralRewardsCol, {
      userId: refData.referrerUserId, referralId: refDoc.id,
      type: "commission", amount: commission,
      description: `10% commission on ${plan} plan signup (₹${paymentAmount})`,
      status: "credited", createdAt: serverTimestamp(), creditedAt: serverTimestamp(),
    });
  }
}

/** Get all referrals made by a user */
export async function getReferrals(userId: string): Promise<Referral[]> {
  const snap = await getDocs(query(referralsCol, where("referrerUserId", "==", userId), orderBy("signedUpAt", "desc")));
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as Referral));
}

/** Get all rewards for a user */
export async function getReferralRewards(userId: string): Promise<ReferralReward[]> {
  const snap = await getDocs(query(referralRewardsCol, where("userId", "==", userId), orderBy("createdAt", "desc")));
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as ReferralReward));
}

/** Find referral code by code string */
export async function findReferralCode(code: string): Promise<ReferralCode | null> {
  const snap = await getDocs(query(referralCodesCol, where("code", "==", code), limit(1)));
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() } as ReferralCode;
}

// ─────────────────────────────────────────────────────────────────────────────
// PAPER TRADING
// ─────────────────────────────────────────────────────────────────────────────

const paperAccountsCol  = collection(db, "paper_accounts");
const paperOrdersCol    = collection(db, "paper_orders");
const paperPositionsCol = collection(db, "paper_positions");

// ── Paper Accounts ───────────────────────────────────────────────────────────

export async function getOrCreatePaperAccount(userId: string): Promise<PaperAccount> {
  const snap = await getDocs(query(paperAccountsCol, where("userId", "==", userId), limit(1)));
  if (!snap.empty) return { id: snap.docs[0].id, ...snap.docs[0].data() } as PaperAccount;

  const initial = 1000000; // ₹10L
  const ref = await addDoc(paperAccountsCol, {
    userId, name: "Paper Trading Account", initialCapital: initial,
    currentBalance: initial, usedMargin: 0, totalPnl: 0, todayPnl: 0,
    totalTrades: 0, winTrades: 0, lossTrades: 0, isActive: true,
    createdAt: serverTimestamp(),
  });
  return {
    id: ref.id, userId, name: "Paper Trading Account", initialCapital: initial,
    currentBalance: initial, usedMargin: 0, totalPnl: 0, todayPnl: 0,
    totalTrades: 0, winTrades: 0, lossTrades: 0, isActive: true,
    createdAt: null as unknown as import("firebase/firestore").Timestamp,
  };
}

export async function updatePaperAccount(id: string, patch: Partial<PaperAccount>): Promise<void> {
  await updateDoc(doc(db, "paper_accounts", id), patch);
}

export async function resetPaperAccount(id: string, capital: number): Promise<void> {
  await updateDoc(doc(db, "paper_accounts", id), {
    currentBalance: capital, usedMargin: 0, totalPnl: 0, todayPnl: 0,
    totalTrades: 0, winTrades: 0, lossTrades: 0, initialCapital: capital,
  });
  // Delete all positions and orders for this account
  const posSnap = await getDocs(query(paperPositionsCol, where("accountId", "==", id)));
  const ordSnap = await getDocs(query(paperOrdersCol, where("accountId", "==", id)));
  await Promise.all([
    ...posSnap.docs.map(d => deleteDoc(d.ref)),
    ...ordSnap.docs.map(d => deleteDoc(d.ref)),
  ]);
}

// ── Paper Orders ─────────────────────────────────────────────────────────────

export async function addPaperOrder(data: Omit<PaperOrder, "id" | "createdAt">): Promise<string> {
  const ref = await addDoc(paperOrdersCol, { ...data, createdAt: serverTimestamp() });
  return ref.id;
}

export async function updatePaperOrder(id: string, patch: Partial<PaperOrder>): Promise<void> {
  await updateDoc(doc(db, "paper_orders", id), patch);
}

export async function getPaperOrders(accountId: string): Promise<PaperOrder[]> {
  const snap = await getDocs(
    query(paperOrdersCol, where("accountId", "==", accountId), orderBy("createdAt", "desc"), limit(200))
  );
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as PaperOrder));
}

// ── Paper Positions ──────────────────────────────────────────────────────────

export async function addPaperPosition(data: Omit<PaperPosition, "id" | "openedAt">): Promise<string> {
  const ref = await addDoc(paperPositionsCol, { ...data, openedAt: serverTimestamp() });
  return ref.id;
}

export async function updatePaperPosition(id: string, patch: Partial<PaperPosition>): Promise<void> {
  await updateDoc(doc(db, "paper_positions", id), patch);
}

export async function deletePaperPosition(id: string): Promise<void> {
  await deleteDoc(doc(db, "paper_positions", id));
}

export async function getPaperPositions(accountId: string): Promise<PaperPosition[]> {
  const snap = await getDocs(query(paperPositionsCol, where("accountId", "==", accountId)));
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as PaperPosition));
}

export async function getClosedPaperPositions(accountId: string): Promise<PaperPosition[]> {
  const snap = await getDocs(
    query(paperPositionsCol, where("accountId", "==", accountId), where("positionType", "==", "CLOSED"), orderBy("closedAt", "desc"), limit(100))
  );
  return snap.docs.map((d: DocumentSnapshot) => ({ id: d.id, ...d.data() } as PaperPosition));
}