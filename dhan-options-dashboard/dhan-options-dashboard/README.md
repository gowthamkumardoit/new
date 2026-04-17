# DhanOptions Pro — Multi-Account Trading Dashboard

A production-grade Next.js 14 dashboard for managing and deploying options trading strategies across 20–50 accounts on NSE/BSE (Nifty, BankNifty, Sensex) via the **Dhan API**.

---

## Tech Stack

- **Next.js 14** (App Router)
- **TypeScript**
- **Tailwind CSS**
- **shadcn/ui** (Badge, Card, Button components)
- **Recharts** (P&L area chart)
- **Lucide React** (icons)
- **Radix UI** (primitives)

---

## Quick Start — Step by Step

### Step 1: Prerequisites

Make sure you have Node.js 18+ installed:
```bash
node -v   # should be 18.x or above
npm -v
```

### Step 2: Create the project from scratch (alternative to using this folder)

```bash
npx create-next-app@latest dhan-options-dashboard \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir=false \
  --import-alias="@/*"

cd dhan-options-dashboard
```

### Step 3: Install all dependencies

```bash
npm install \
  class-variance-authority \
  clsx \
  tailwind-merge \
  lucide-react \
  recharts \
  date-fns \
  @radix-ui/react-slot \
  @radix-ui/react-dialog \
  @radix-ui/react-select \
  @radix-ui/react-tabs \
  @radix-ui/react-scroll-area \
  @radix-ui/react-tooltip \
  @radix-ui/react-separator
```

### Step 4: Initialize shadcn/ui

```bash
npx shadcn@latest init
```

When prompted, choose:
- Style: **Default**
- Base color: **Slate**
- CSS variables: **Yes**

### Step 5: Add shadcn components (optional — we have custom versions already)

```bash
npx shadcn@latest add button
npx shadcn@latest add card
npx shadcn@latest add badge
npx shadcn@latest add dialog
npx shadcn@latest add select
npx shadcn@latest add tabs
npx shadcn@latest add scroll-area
npx shadcn@latest add tooltip
npx shadcn@latest add separator
```

### Step 6: If you received this project as a zip, just install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Project Structure

```
dhan-options-dashboard/
├── app/
│   ├── globals.css          # Global styles + CSS variables (dark theme)
│   ├── layout.tsx           # Root layout (Topbar + Sidebar + main)
│   ├── page.tsx             # Dashboard home page
│   ├── strategies/page.tsx  # Strategy Builder page
│   ├── accounts/page.tsx    # Account Management page
│   ├── deploy/page.tsx      # Deploy page
│   ├── logs/page.tsx        # Activity Log page
│   └── settings/page.tsx    # Settings page
│
├── components/
│   ├── ui/                  # Base UI components (shadcn-style)
│   │   ├── badge.tsx
│   │   ├── button.tsx
│   │   └── card.tsx
│   └── dashboard/           # Feature components
│       ├── Topbar.tsx        # Live market ticker + header
│       ├── Sidebar.tsx       # Collapsible nav sidebar
│       ├── StatCards.tsx     # 6 KPI summary cards
│       ├── PnlChart.tsx      # Combined P&L area chart (Recharts)
│       ├── QuickDeploy.tsx   # Deploy panel with risk controls
│       ├── StrategyTable.tsx # Strategy list with pause/stop controls
│       ├── AccountGrid.tsx   # 20-account card grid with selection
│       └── ActivityLog.tsx   # Real-time trade activity log
│
├── lib/
│   ├── utils.ts             # cn(), formatINR(), formatNumber()
│   └── data.ts              # Types + mock data (replace with Dhan API)
│
├── tailwind.config.ts
├── tsconfig.json
├── next.config.mjs
├── components.json          # shadcn config
└── package.json
```

---

## Key Features

| Feature | Details |
|---|---|
| Live market ticker | NIFTY, BANKNIFTY, SENSEX, INDIA VIX with simulated live updates |
| Stat cards | Combined P&L, active accounts, strategies live, capital deployed, open positions, win rate |
| P&L chart | Area chart of intraday combined P&L across all accounts |
| Strategy table | All strategies with status, win rate, P&L, pause/stop controls |
| Account grid | 20 accounts with individual P&L, multi-select for targeted deploy |
| Quick deploy | Strategy + account group + lots + risk controls in one panel |
| Activity log | Per-account trade events with type badges (SUCCESS/ERROR/WARNING/INFO) |
| Collapsible sidebar | 5-page navigation with collapse toggle |

---

## Connecting to Dhan API

Replace mock data in `lib/data.ts` with real API calls. Dhan API docs: https://dhanhq.co/docs/latest/

### Example: Fetch live positions

```typescript
// lib/dhan.ts
const DHAN_BASE = "https://api.dhan.co";

export async function getPositions(accessToken: string) {
  const res = await fetch(`${DHAN_BASE}/positions`, {
    headers: {
      "access-token": accessToken,
      "Content-Type": "application/json",
    },
  });
  return res.json();
}
```

### Example: Place an order across accounts

```typescript
export async function placeOrder(accessToken: string, order: {
  dhanClientId: string;
  tradingSymbol: string;
  transactionType: "BUY" | "SELL";
  exchangeSegment: "NSE_FNO" | "BSE_FNO";
  productType: "INTRADAY" | "CNC";
  orderType: "MARKET" | "LIMIT";
  quantity: number;
  price?: number;
}) {
  const res = await fetch(`${DHAN_BASE}/orders`, {
    method: "POST",
    headers: {
      "access-token": accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(order),
  });
  return res.json();
}
```

---

## Next Development Steps

1. **Dhan API integration** — real positions, orders, P&L per account
2. **Strategy Builder page** — full form to create/save custom strategies
3. **Deploy page** — multi-account order execution with confirmation modal
4. **WebSocket** — real-time price feed using Dhan's market feed API
5. **Auth** — NextAuth.js or JWT-based login for the dashboard
6. **Database** — PostgreSQL/Supabase to persist strategies and account configs

---

## Scripts

```bash
npm run dev      # Start development server (localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```
