"use client";

import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { getMarketHolidays } from "@/lib/market-hours";
import {
  Calendar, ChevronLeft, ChevronRight, Clock, AlertTriangle,
  TrendingUp, Globe, Landmark, BarChart3, IndianRupee,
  Flame, Star, Filter, Bell, DollarSign, Flag, Building2,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────

type Impact   = "high" | "medium" | "low";
type Category = "rbi" | "expiry" | "fii_dii" | "global" | "corporate" | "economic" | "ipo" | "us_fed" | "us_data" | "us_holiday";

interface CalendarEvent {
  date:        string;   // YYYY-MM-DD
  time?:       string;   // HH:MM IST
  title:       string;
  description: string;
  category:    Category;
  impact:      Impact;
  recurring?:  string;   // e.g. "Weekly Thursday", "Bi-monthly"
}

// ── Static Events Data ───────────────────────────────────────────────────────

// getMarketHolidays is now imported from @/lib/market-hours

function fmtDateStr(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Find all days in a month matching a weekday (0=Sun, 1=Mon, ..., 6=Sat)
function findWeekdays(year: number, month: number, weekday: number): number[] {
  const days: number[] = [];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    if (new Date(year, month, d).getDay() === weekday) days.push(d);
  }
  return days;
}

// Shift a date backward to previous trading day if it's a holiday or weekend
function shiftIfHoliday(year: number, month: number, day: number, holidays: Set<string>): { y: number; m: number; d: number } {
  let dt = new Date(year, month, day);
  // Move backward until we find a trading day (not weekend, not holiday)
  for (let i = 0; i < 7; i++) {
    const dow = dt.getDay();
    const ds  = fmtDateStr(dt.getFullYear(), dt.getMonth(), dt.getDate());
    if (dow !== 0 && dow !== 6 && !holidays.has(ds)) {
      return { y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate() };
    }
    dt.setDate(dt.getDate() - 1);
  }
  return { y: year, m: month, d: day }; // fallback
}

function generateExpiryDates(year: number, month: number): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const holidays = getMarketHolidays(year);

  // ── NIFTY: Weekly expiry on Tuesday ──────────────────────────────────
  // If Tuesday is a holiday → Monday
  const tuesdays = findWeekdays(year, month, 2); // 2 = Tuesday
  tuesdays.forEach(d => {
    const shifted = shiftIfHoliday(year, month, d, holidays);
    const dateStr = fmtDateStr(shifted.y, shifted.m, shifted.d);
    const wasShifted = shifted.d !== d || shifted.m !== month;
    events.push({
      date: dateStr,
      time: "15:30",
      title: "NIFTY Weekly Expiry",
      description: `NIFTY 50 weekly options expiry.${wasShifted ? " (Shifted from Tuesday due to holiday)" : ""} Increased gamma risk near ATM strikes.`,
      category: "expiry",
      impact: "medium",
      recurring: "Every Tuesday",
    });
  });

  // ── SENSEX: Weekly expiry on Thursday ────────────────────────────────
  // If Thursday is a holiday → Wednesday (previous trading day)
  const thursdays = findWeekdays(year, month, 4); // 4 = Thursday
  thursdays.forEach(d => {
    const shifted = shiftIfHoliday(year, month, d, holidays);
    const dateStr = fmtDateStr(shifted.y, shifted.m, shifted.d);
    const wasShifted = shifted.d !== d || shifted.m !== month;
    events.push({
      date: dateStr,
      time: "15:30",
      title: "SENSEX Weekly Expiry",
      description: `SENSEX weekly options expiry.${wasShifted ? " (Shifted from Thursday due to holiday)" : ""} BSE derivatives settlement.`,
      category: "expiry",
      impact: "medium",
      recurring: "Every Thursday",
    });
  });

  // ── BANKNIFTY: Monthly expiry on last Tuesday ────────────────────────
  // No weekly expiry. Only last Tuesday of the month.
  // If last Tuesday is a holiday → shifts to Monday
  if (tuesdays.length > 0) {
    const lastTuesday = tuesdays[tuesdays.length - 1];
    const shifted = shiftIfHoliday(year, month, lastTuesday, holidays);
    const dateStr = fmtDateStr(shifted.y, shifted.m, shifted.d);
    const wasShifted = shifted.d !== lastTuesday || shifted.m !== month;
    events.push({
      date: dateStr,
      time: "15:30",
      title: "BANKNIFTY Monthly Expiry",
      description: `BANK NIFTY monthly options & futures expiry.${wasShifted ? " (Shifted from last Tuesday due to holiday)" : ""} High volatility expected. All monthly contracts settle.`,
      category: "expiry",
      impact: "high",
      recurring: "Last Tuesday of month",
    });
  }

  return events;
}

function getStaticEvents(year: number): CalendarEvent[] {
  return [
    // RBI Policy
    { date: `${year}-04-09`, time: "10:00", title: "RBI Monetary Policy Decision", description: "Reserve Bank of India interest rate decision & policy stance. Markets react sharply to unexpected changes.", category: "rbi", impact: "high" },
    { date: `${year}-06-06`, time: "10:00", title: "RBI Monetary Policy Decision", description: "Bi-monthly monetary policy review. Watch for repo rate, CRR, and stance changes.", category: "rbi", impact: "high" },
    { date: `${year}-08-08`, time: "10:00", title: "RBI Monetary Policy Decision", description: "August monetary policy. Key for H2 market direction.", category: "rbi", impact: "high" },
    { date: `${year}-10-09`, time: "10:00", title: "RBI Monetary Policy Decision", description: "October policy review. Festival season liquidity management.", category: "rbi", impact: "high" },
    { date: `${year}-12-05`, time: "10:00", title: "RBI Monetary Policy Decision", description: "Last policy review of the year. Sets tone for next fiscal.", category: "rbi", impact: "high" },

    // ═══════════════════════════════════════════════════════════════════════
    // US CALENDAR — FOMC, CPI, NFP, GDP, US Holidays
    // ═══════════════════════════════════════════════════════════════════════

    // US FOMC Meetings 2026 (from federalreserve.gov)
    // Rate decision at 2:00 PM ET = 11:30 PM IST (same day)
    ...(year === 2026 ? [
      { date: "2026-01-28", time: "23:30", title: "US FOMC Rate Decision", description: "Jan 27-28 meeting. Fed sets federal funds rate. IST: 11:30 PM. Press conference follows at midnight IST.", category: "us_fed" as Category, impact: "high" as Impact },
      { date: "2026-03-18", time: "23:30", title: "US FOMC Rate Decision + Dot Plot", description: "Mar 17-18 meeting with Summary of Economic Projections (SEP) & dot plot. Major volatility event.", category: "us_fed" as Category, impact: "high" as Impact },
      { date: "2026-04-29", time: "23:30", title: "US FOMC Rate Decision", description: "Apr 28-29 meeting. Watch for balance sheet (QT) guidance.", category: "us_fed" as Category, impact: "high" as Impact },
      { date: "2026-06-17", time: "23:30", title: "US FOMC Rate Decision + Dot Plot", description: "Jun 16-17 meeting with SEP & updated projections. Key mid-year signal.", category: "us_fed" as Category, impact: "high" as Impact },
      { date: "2026-07-29", time: "23:30", title: "US FOMC Rate Decision", description: "Jul 28-29 meeting. Mid-year policy assessment.", category: "us_fed" as Category, impact: "high" as Impact },
      { date: "2026-09-16", time: "23:30", title: "US FOMC Rate Decision + Dot Plot", description: "Sep 15-16 meeting with SEP. Historically most volatile FOMC of the year.", category: "us_fed" as Category, impact: "high" as Impact },
      { date: "2026-10-28", time: "23:30", title: "US FOMC Rate Decision", description: "Oct 27-28 meeting.", category: "us_fed" as Category, impact: "high" as Impact },
      { date: "2026-12-09", time: "23:30", title: "US FOMC Rate Decision + Dot Plot", description: "Dec 8-9 final meeting of 2026 with SEP & 2027 outlook. Year-end positioning.", category: "us_fed" as Category, impact: "high" as Impact },
    ] : []),

    // US Non-Farm Payrolls (NFP) — first Friday of each month at 8:30 AM ET = 6:00 PM IST
    ...(year === 2026 ? [
      { date: "2026-01-09", time: "18:00", title: "US Non-Farm Payrolls (Dec)", description: "December employment report. 8:30 AM ET / 6:00 PM IST. Strong data = hawkish Fed = INR pressure.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-02-06", time: "18:00", title: "US Non-Farm Payrolls (Jan)", description: "January jobs data. First NFP of the year sets market tone.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-03-06", time: "18:00", title: "US Non-Farm Payrolls (Feb)", description: "February employment report.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-04-03", time: "18:00", title: "US Non-Farm Payrolls (Mar)", description: "March jobs data. Q1 employment trend.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-05-08", time: "18:00", title: "US Non-Farm Payrolls (Apr)", description: "April employment report. Key for May FOMC.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-06-05", time: "18:00", title: "US Non-Farm Payrolls (May)", description: "May jobs data.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-07-02", time: "18:00", title: "US Non-Farm Payrolls (Jun)", description: "June employment. H1 summary.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-08-07", time: "18:00", title: "US Non-Farm Payrolls (Jul)", description: "July jobs data.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-09-04", time: "18:00", title: "US Non-Farm Payrolls (Aug)", description: "August employment. Key for Sep FOMC.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-10-02", time: "18:00", title: "US Non-Farm Payrolls (Sep)", description: "September jobs data.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-11-06", time: "18:00", title: "US Non-Farm Payrolls (Oct)", description: "October employment report.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-12-04", time: "18:00", title: "US Non-Farm Payrolls (Nov)", description: "November jobs data. Year-end labor market.", category: "us_data" as Category, impact: "high" as Impact },
    ] : []),

    // US CPI — typically mid-month at 8:30 AM ET = 6:00 PM IST
    ...(year === 2026 ? [
      { date: "2026-01-13", time: "18:00", title: "US CPI (Dec data)", description: "December inflation report. Above forecast = hawkish Fed = risk-off globally.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-02-11", time: "18:00", title: "US CPI (Jan data)", description: "January CPI. New year inflation trend.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-03-11", time: "18:00", title: "US CPI (Feb data)", description: "February inflation data.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-04-10", time: "18:00", title: "US CPI (Mar data)", description: "March CPI. Q1 inflation picture.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-05-12", time: "18:00", title: "US CPI (Apr data)", description: "April inflation report.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-06-10", time: "18:00", title: "US CPI (May data)", description: "May CPI. Key input for June FOMC.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-07-14", time: "18:00", title: "US CPI (Jun data)", description: "June inflation. H1 inflation summary.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-08-12", time: "18:00", title: "US CPI (Jul data)", description: "July CPI data.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-09-11", time: "18:00", title: "US CPI (Aug data)", description: "August inflation. Key for Sep FOMC.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-10-13", time: "18:00", title: "US CPI (Sep data)", description: "September CPI.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-11-10", time: "18:00", title: "US CPI (Oct data)", description: "October inflation report.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-12-10", time: "18:00", title: "US CPI (Nov data)", description: "November CPI. Year-end inflation.", category: "us_data" as Category, impact: "high" as Impact },
    ] : []),

    // US GDP — quarterly, released ~1 month after quarter end
    ...(year === 2026 ? [
      { date: "2026-01-29", time: "18:00", title: "US GDP Q4 2025 (Advance)", description: "First estimate of Q4 2025 GDP. Advance reading — most market-moving GDP release.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-04-29", time: "18:00", title: "US GDP Q1 2026 (Advance)", description: "First estimate of Q1 2026 GDP growth.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-07-30", time: "18:00", title: "US GDP Q2 2026 (Advance)", description: "First estimate of Q2 2026 GDP. Mid-year growth signal.", category: "us_data" as Category, impact: "high" as Impact },
      { date: "2026-10-29", time: "18:00", title: "US GDP Q3 2026 (Advance)", description: "First estimate of Q3 2026 GDP.", category: "us_data" as Category, impact: "high" as Impact },
    ] : []),

    // US Market Holidays 2026 (NYSE/NASDAQ closed)
    ...(year === 2026 ? [
      { date: "2026-01-01", title: "US New Year's Day — NYSE Closed", description: "NYSE & NASDAQ closed. US futures halt affects SGX NIFTY.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-01-19", title: "MLK Jr. Day — NYSE Closed", description: "NYSE & NASDAQ closed for Martin Luther King Jr. Day.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-02-16", title: "Presidents' Day — NYSE Closed", description: "NYSE & NASDAQ closed for Washington's Birthday.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-04-03", title: "Good Friday — NYSE Closed", description: "NYSE & NASDAQ closed. Indian market also closed.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-05-25", title: "Memorial Day — NYSE Closed", description: "NYSE & NASDAQ closed for Memorial Day.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-06-19", title: "Juneteenth — NYSE Closed", description: "NYSE & NASDAQ closed for Juneteenth.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-07-03", title: "Independence Day (observed) — NYSE Closed", description: "NYSE & NASDAQ closed. July 4 falls on Saturday, observed Friday.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-09-07", title: "Labor Day — NYSE Closed", description: "NYSE & NASDAQ closed for Labor Day.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-11-26", title: "Thanksgiving — NYSE Closed", description: "NYSE & NASDAQ closed for Thanksgiving.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-11-27", title: "Black Friday — NYSE Early Close 1 PM ET", description: "NYSE & NASDAQ close early at 1:00 PM ET (11:30 PM IST). Low liquidity.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-12-24", title: "Christmas Eve — NYSE Early Close 1 PM ET", description: "NYSE & NASDAQ close early at 1:00 PM ET. Thin trading.", category: "us_holiday" as Category, impact: "low" as Impact },
      { date: "2026-12-25", title: "Christmas — NYSE Closed", description: "NYSE & NASDAQ closed. Global markets low volume.", category: "us_holiday" as Category, impact: "low" as Impact },
    ] : []),

    // Indian Economic Data
    { date: `${year}-04-15`, time: "17:30", title: "India CPI Inflation Data", description: "Consumer Price Index data release. Above 6% = hawkish RBI risk.", category: "economic", impact: "high" },
    { date: `${year}-05-12`, time: "17:30", title: "India CPI Inflation Data", description: "April CPI release. Key input for June RBI policy.", category: "economic", impact: "high" },
    { date: `${year}-05-30`, time: "17:30", title: "India GDP Data (Q4)", description: "Q4 FY26 GDP growth rate. Market sentiment driver.", category: "economic", impact: "high" },
    { date: `${year}-06-16`, time: "17:30", title: "India WPI Data", description: "Wholesale Price Index. Leading indicator for CPI trends.", category: "economic", impact: "medium" },
    { date: `${year}-07-01`, time: "09:00", title: "GST Collection Data", description: "Monthly GST collections. Proxy for economic activity.", category: "economic", impact: "medium" },
    { date: `${year}-08-01`, time: "09:00", title: "GST Collection Data", description: "July GST numbers. High season indicator.", category: "economic", impact: "medium" },

    // FII/DII
    { date: `${year}-04-14`, time: "08:30", title: "FII/DII Monthly Activity Report", description: "Provisional data on foreign and domestic institutional flows. Net buying/selling trends.", category: "fii_dii", impact: "medium" },

    // Corporate
    { date: `${year}-04-15`, title: "Q4 Results Season Begins", description: "TCS, Infosys kick off Q4 FY26 earnings season. IT sector sets the tone.", category: "corporate", impact: "high" },
    { date: `${year}-07-15`, title: "Q1 Results Season Begins", description: "Q1 FY27 results begin. Watch for revenue growth and margin commentary.", category: "corporate", impact: "high" },
    { date: `${year}-10-15`, title: "Q2 Results Season Begins", description: "Q2 FY27 results. Festival quarter performance.", category: "corporate", impact: "high" },
    { date: `${year}-01-15`, title: "Q3 Results Season Begins", description: "Q3 FY27 results. Calendar year-end performance.", category: "corporate", impact: "high" },

    // Market holidays 2026 (from NSE circular)
    ...(year === 2026 ? [
      { date: "2026-01-15", title: "Maharashtra Municipal Elections — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-01-26", title: "Republic Day — Market Closed", description: "NSE & BSE closed for Republic Day.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-03-03", title: "Holi — Market Closed", description: "NSE & BSE closed for Holi festival.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-03-26", title: "Shri Ram Navami — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-03-31", title: "Shri Mahavir Jayanti — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-04-03", title: "Good Friday — Market Closed", description: "NSE & BSE closed for Good Friday.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-04-14", title: "Dr. Ambedkar Jayanti — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-05-01", title: "Maharashtra Day — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-05-28", title: "Bakri Id — Market Closed", description: "NSE & BSE closed for Bakri Id (Eid al-Adha).", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-06-26", title: "Muharram — Market Closed", description: "NSE & BSE closed for Muharram.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-09-14", title: "Ganesh Chaturthi — Market Closed", description: "NSE & BSE closed for Ganesh Chaturthi.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-10-02", title: "Gandhi Jayanti — Market Closed", description: "NSE & BSE closed for Mahatma Gandhi Jayanti.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-10-20", title: "Dussehra — Market Closed", description: "NSE & BSE closed for Dussehra (Vijayadashami).", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-11-08", title: "Diwali Muhurat Trading", description: "Special one-hour Muhurat trading session on Diwali Laxmi Pujan (Sunday). Timing to be announced by NSE.", category: "economic" as Category, impact: "medium" as Impact },
      { date: "2026-11-10", title: "Diwali (Balipratipada) — Market Closed", description: "NSE & BSE closed for Diwali Balipratipada.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-11-24", title: "Guru Nanak Jayanti — Market Closed", description: "NSE & BSE closed for Prakash Gurpurb Sri Guru Nanak Dev.", category: "economic" as Category, impact: "low" as Impact },
      { date: "2026-12-25", title: "Christmas — Market Closed", description: "NSE & BSE closed for Christmas.", category: "economic" as Category, impact: "low" as Impact },
    ] : [
      // Fallback for other years — common holidays
      { date: `${year}-01-26`, title: "Republic Day — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: `${year}-08-15`, title: "Independence Day — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: `${year}-10-02`, title: "Gandhi Jayanti — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
      { date: `${year}-12-25`, title: "Christmas — Market Closed", description: "NSE & BSE closed.", category: "economic" as Category, impact: "low" as Impact },
    ]),

  ];
}

// ── Category config ──────────────────────────────────────────────────────────

const CATEGORIES: Record<Category, { label: string; icon: typeof Calendar; color: string; bgColor: string }> = {
  rbi:        { label: "RBI Policy",   icon: Landmark,     color: "text-blue-400",    bgColor: "bg-blue-500/15 border-blue-500/20" },
  expiry:     { label: "Expiry",       icon: Clock,        color: "text-amber-400",   bgColor: "bg-amber-500/15 border-amber-500/20" },
  fii_dii:    { label: "FII/DII",     icon: BarChart3,    color: "text-violet-400",  bgColor: "bg-violet-500/15 border-violet-500/20" },
  global:     { label: "Global",       icon: Globe,        color: "text-cyan-400",    bgColor: "bg-cyan-500/15 border-cyan-500/20" },
  corporate:  { label: "Corporate",    icon: TrendingUp,   color: "text-emerald-400", bgColor: "bg-emerald-500/15 border-emerald-500/20" },
  economic:   { label: "India Data",   icon: IndianRupee,  color: "text-pink-400",    bgColor: "bg-pink-500/15 border-pink-500/20" },
  ipo:        { label: "IPO",          icon: Star,         color: "text-orange-400",  bgColor: "bg-orange-500/15 border-orange-500/20" },
  us_fed:     { label: "US Fed",       icon: Building2,    color: "text-sky-400",     bgColor: "bg-sky-500/15 border-sky-500/20" },
  us_data:    { label: "US Data",      icon: DollarSign,   color: "text-green-400",   bgColor: "bg-green-500/15 border-green-500/20" },
  us_holiday: { label: "US Holiday",   icon: Flag,         color: "text-red-400",     bgColor: "bg-red-500/15 border-red-500/20" },
};

const IMPACT_CONFIG: Record<Impact, { label: string; color: string; dot: string }> = {
  high:   { label: "High",   color: "text-rose-400",    dot: "bg-rose-400" },
  medium: { label: "Medium", color: "text-amber-400",   dot: "bg-amber-400" },
  low:    { label: "Low",    color: "text-emerald-400", dot: "bg-emerald-400" },
};

// ── Main Page ────────────────────────────────────────────────────────────────

export default function EconomicCalendarPage() {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [viewYear, setViewYear]   = useState(today.getFullYear());
  const [filterCat, setFilterCat] = useState<Category | "all">("all");
  const [filterImpact, setFilterImpact] = useState<Impact | "all">("all");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  // Generate all events for the viewed year
  const allEvents = useMemo(() => {
    const staticEvents = getStaticEvents(viewYear);
    const expiryEvents: CalendarEvent[] = [];
    for (let m = 0; m < 12; m++) {
      expiryEvents.push(...generateExpiryDates(viewYear, m));
    }
    return [...staticEvents, ...expiryEvents].sort((a, b) => a.date.localeCompare(b.date));
  }, [viewYear]);

  // Filter events for current month view
  const monthEvents = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}`;
    return allEvents
      .filter(e => e.date.startsWith(prefix))
      .filter(e => filterCat === "all" || e.category === filterCat)
      .filter(e => filterImpact === "all" || e.impact === filterImpact);
  }, [allEvents, viewMonth, viewYear, filterCat, filterImpact]);

  // Upcoming events (next 14 days from today)
  const upcomingEvents = useMemo(() => {
    const futureDate = new Date(today);
    futureDate.setDate(futureDate.getDate() + 14);
    const futureStr = `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(2, "0")}-${String(futureDate.getDate()).padStart(2, "0")}`;
    return allEvents.filter(e => e.date >= todayStr && e.date <= futureStr);
  }, [allEvents, todayStr]);

  // Calendar grid data
  const calendarGrid = useMemo(() => {
    const firstDay    = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const grid: (number | null)[] = [];

    for (let i = 0; i < firstDay; i++) grid.push(null);
    for (let d = 1; d <= daysInMonth; d++) grid.push(d);
    while (grid.length % 7 !== 0) grid.push(null);

    return grid;
  }, [viewMonth, viewYear]);

  // Events by date for the calendar
  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    monthEvents.forEach(e => {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    });
    return map;
  }, [monthEvents]);

  function getDateStr(day: number) {
    return `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  const monthName = new Date(viewYear, viewMonth).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const selectedEvents = selectedDate ? (eventsByDate[selectedDate] ?? []) : [];

  return (
    <div className="p-6 space-y-5 min-h-full grid-pattern">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            Economic Calendar
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            RBI policy, F&O expiry, global events, earnings & market holidays
          </p>
        </div>
      </div>

      {/* Upcoming events strip */}
      {upcomingEvents.length > 0 && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-4">
          <div className="flex items-center gap-2 mb-3">
            <Bell className="h-4 w-4 text-amber-400" />
            <span className="text-sm font-bold text-amber-400">Upcoming Events (Next 14 Days)</span>
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400">{upcomingEvents.length}</span>
          </div>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {upcomingEvents.slice(0, 8).map((e, i) => {
              const cat = CATEGORIES[e.category];
              const imp = IMPACT_CONFIG[e.impact];
              const isToday = e.date === todayStr;
              return (
                <div key={`${e.date}-${i}`} className={cn(
                  "shrink-0 rounded-xl border bg-card p-3 min-w-[200px] max-w-[240px]",
                  isToday ? "border-primary/30 bg-primary/[0.04]" : "border-border/40",
                )}>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={cn("h-1.5 w-1.5 rounded-full", imp.dot)} />
                    <span className="text-[10px] font-mono text-muted-foreground">
                      {new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      {e.time && ` · ${e.time}`}
                    </span>
                    {isToday && <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[8px] font-bold text-primary uppercase">Today</span>}
                  </div>
                  <p className="text-xs font-semibold text-foreground truncate">{e.title}</p>
                  <span className={cn("inline-flex items-center gap-1 mt-1 rounded-full border px-2 py-0.5 text-[8px] font-bold uppercase", cat.bgColor, cat.color)}>
                    <cat.icon className="h-2.5 w-2.5" />
                    {cat.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Filter:</span>
        </div>

        {/* Category filter */}
        <div className="flex flex-wrap gap-1.5">
          <button onClick={() => setFilterCat("all")}
            className={cn("rounded-lg px-3 py-1.5 text-[11px] font-medium border transition-all",
              filterCat === "all" ? "bg-primary/15 text-primary border-primary/30" : "border-border/40 text-muted-foreground hover:text-foreground bg-card")}>
            All
          </button>
          {(Object.entries(CATEGORIES) as [Category, typeof CATEGORIES[Category]][]).map(([key, cat]) => (
            <button key={key} onClick={() => setFilterCat(key)}
              className={cn("rounded-lg px-3 py-1.5 text-[11px] font-medium border transition-all flex items-center gap-1.5",
                filterCat === key ? cn(cat.bgColor, cat.color) : "border-border/40 text-muted-foreground hover:text-foreground bg-card")}>
              <cat.icon className="h-3 w-3" />
              {cat.label}
            </button>
          ))}
        </div>

        {/* Impact filter */}
        <div className="flex gap-1.5 ml-auto">
          {(["all", "high", "medium", "low"] as const).map(imp => (
            <button key={imp} onClick={() => setFilterImpact(imp)}
              className={cn("rounded-lg px-3 py-1.5 text-[11px] font-medium border transition-all flex items-center gap-1.5",
                filterImpact === imp
                  ? imp === "all" ? "bg-primary/15 text-primary border-primary/30"
                    : cn(IMPACT_CONFIG[imp as Impact].color, "border-current/30 bg-current/10")
                  : "border-border/40 text-muted-foreground hover:text-foreground bg-card")}>
              {imp !== "all" && <span className={cn("h-1.5 w-1.5 rounded-full", IMPACT_CONFIG[imp as Impact].dot)} />}
              {imp === "all" ? "All Impact" : IMPACT_CONFIG[imp as Impact].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_380px] gap-5">

        {/* ── Calendar Grid ──────────────────────────────────────────────── */}
        <div className="rounded-2xl border border-border/50 bg-card p-5">
          {/* Month nav */}
          <div className="flex items-center justify-between mb-5">
            <button onClick={() => { if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); } else setViewMonth(m => m - 1); }}
              className="rounded-lg p-2 hover:bg-accent transition-colors">
              <ChevronLeft className="h-4 w-4 text-muted-foreground" />
            </button>
            <h3 className="text-base font-bold text-foreground">{monthName}</h3>
            <button onClick={() => { if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); } else setViewMonth(m => m + 1); }}
              className="rounded-lg p-2 hover:bg-accent transition-colors">
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
              <div key={d} className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground py-2">{d}</div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarGrid.map((day, i) => {
              if (day === null) return <div key={`empty-${i}`} />;

              const dateStr = getDateStr(day);
              const dayEvents = eventsByDate[dateStr] ?? [];
              const isToday    = dateStr === todayStr;
              const isSelected = dateStr === selectedDate;
              const hasHigh    = dayEvents.some(e => e.impact === "high");

              return (
                <button
                  key={dateStr}
                  onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                  className={cn(
                    "relative rounded-xl p-2 min-h-[64px] text-left transition-all border",
                    isSelected ? "border-primary/40 bg-primary/[0.06]" :
                    isToday    ? "border-primary/20 bg-primary/[0.03]" :
                    dayEvents.length > 0 ? "border-border/30 bg-accent/30 hover:border-border/60" :
                    "border-transparent hover:bg-accent/20",
                  )}
                >
                  <span className={cn(
                    "text-sm font-medium",
                    isToday ? "text-primary font-bold" : "text-foreground",
                  )}>
                    {day}
                  </span>

                  {/* Event dots */}
                  {dayEvents.length > 0 && (
                    <div className="flex gap-0.5 mt-1 flex-wrap">
                      {dayEvents.slice(0, 3).map((e, j) => (
                        <span key={j} className={cn("h-1.5 w-1.5 rounded-full", IMPACT_CONFIG[e.impact].dot)} />
                      ))}
                      {dayEvents.length > 3 && (
                        <span className="text-[8px] text-muted-foreground">+{dayEvents.length - 3}</span>
                      )}
                    </div>
                  )}

                  {/* High impact indicator */}
                  {hasHigh && (
                    <AlertTriangle className="absolute top-1.5 right-1.5 h-3 w-3 text-rose-400/60" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border/30">
            {(["high", "medium", "low"] as Impact[]).map(imp => (
              <div key={imp} className="flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", IMPACT_CONFIG[imp].dot)} />
                <span className="text-[10px] text-muted-foreground">{IMPACT_CONFIG[imp].label} Impact</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Event List Panel ────────────────────────────────────────────── */}
        <div className="space-y-4">

          {/* Selected date events */}
          {selectedDate && (
            <div className="rounded-2xl border border-border/50 bg-card p-5">
              <h3 className="text-sm font-bold text-foreground mb-3">
                {new Date(selectedDate + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </h3>
              {selectedEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No events on this date</p>
              ) : (
                <div className="space-y-3">
                  {selectedEvents.map((e, i) => {
                    const cat = CATEGORIES[e.category];
                    const imp = IMPACT_CONFIG[e.impact];
                    return (
                      <div key={i} className="rounded-xl border border-border/30 bg-background/50 p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={cn("h-2 w-2 rounded-full", imp.dot)} />
                          <span className={cn("text-[10px] font-bold uppercase", imp.color)}>{imp.label}</span>
                          {e.time && <span className="text-[10px] text-muted-foreground font-mono ml-auto">{e.time} IST</span>}
                        </div>
                        <p className="text-sm font-semibold text-foreground mb-1">{e.title}</p>
                        <p className="text-xs text-muted-foreground leading-relaxed mb-2">{e.description}</p>
                        <div className="flex items-center gap-2">
                          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase", cat.bgColor, cat.color)}>
                            <cat.icon className="h-2.5 w-2.5" />
                            {cat.label}
                          </span>
                          {e.recurring && (
                            <span className="text-[9px] text-muted-foreground/60">{e.recurring}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Month event list */}
          <div className="rounded-2xl border border-border/50 bg-card p-5">
            <h3 className="text-sm font-bold text-foreground mb-3">
              All Events — {new Date(viewYear, viewMonth).toLocaleDateString("en-IN", { month: "long" })}
              <span className="ml-2 rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-bold text-primary">{monthEvents.length}</span>
            </h3>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {monthEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">No events this month matching your filters</p>
              ) : monthEvents.map((e, i) => {
                const cat = CATEGORIES[e.category];
                const imp = IMPACT_CONFIG[e.impact];
                const isToday = e.date === todayStr;
                return (
                  <button key={`${e.date}-${i}`}
                    onClick={() => setSelectedDate(e.date)}
                    className={cn(
                      "w-full text-left rounded-xl border p-3 transition-all hover:bg-accent/30",
                      isToday ? "border-primary/20 bg-primary/[0.03]" : "border-border/20",
                    )}>
                    <div className="flex items-center gap-2">
                      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", imp.dot)} />
                      <span className="text-[11px] font-mono text-muted-foreground">
                        {new Date(e.date + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      </span>
                      <span className={cn("rounded-full border px-1.5 py-0.5 text-[8px] font-bold uppercase", cat.bgColor, cat.color)}>
                        {cat.label}
                      </span>
                      {isToday && <span className="rounded-full bg-primary/20 px-1.5 py-0.5 text-[8px] font-bold text-primary uppercase ml-auto">Today</span>}
                    </div>
                    <p className="text-xs font-medium text-foreground mt-1 truncate">{e.title}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
