import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface NewsItem {
  title:       string;
  link:        string;
  source:      string;
  pubDate:     string;
  description: string;
  category:    string;
}

// ── Feed sources ─────────────────────────────────────────────────────────────
// Multiple RSS sources per category for breadth + reliability.
// If one source is down, others still populate the feed.

const FEEDS: { url: string; category: string; fallbackSource?: string }[] = [
  // ── Market News ──────────────────────────────────────────────────────────
  // Moneycontrol
  { url: "https://www.moneycontrol.com/rss/marketreports.xml",            category: "Market", fallbackSource: "Moneycontrol" },
  { url: "https://www.moneycontrol.com/rss/stocksinnews.xml",             category: "Market", fallbackSource: "Moneycontrol" },
  // Economic Times
  { url: "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms", category: "Market", fallbackSource: "Economic Times" },
  { url: "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms", category: "Market", fallbackSource: "ET Markets" },
  // Livemint
  { url: "https://www.livemint.com/rss/markets",                          category: "Market", fallbackSource: "Livemint" },
  // Business Standard
  { url: "https://www.business-standard.com/rss/markets-106.rss",         category: "Market", fallbackSource: "Business Standard" },
  // NDTV Profit
  { url: "https://feeds.feedburner.com/ndtvprofit-latest",                 category: "Market", fallbackSource: "NDTV Profit" },
  // Google News (market catch-all)
  { url: "https://news.google.com/rss/search?q=NSE+BSE+stock+market+India&hl=en-IN&gl=IN&ceid=IN:en", category: "Market" },

  // ── Options & Derivatives ────────────────────────────────────────────────
  { url: "https://news.google.com/rss/search?q=NIFTY+BANKNIFTY+options+expiry+trading+India&hl=en-IN&gl=IN&ceid=IN:en", category: "Options" },
  { url: "https://news.google.com/rss/search?q=options+chain+implied+volatility+OI+India&hl=en-IN&gl=IN&ceid=IN:en", category: "Options" },

  // ── RBI & Monetary Policy ────────────────────────────────────────────────
  { url: "https://news.google.com/rss/search?q=RBI+monetary+policy+repo+rate+India&hl=en-IN&gl=IN&ceid=IN:en", category: "RBI" },
  { url: "https://economictimes.indiatimes.com/news/economy/policy/rssfeeds/1545475.cms", category: "RBI", fallbackSource: "ET Economy" },

  // ── FII / DII ────────────────────────────────────────────────────────────
  { url: "https://news.google.com/rss/search?q=FII+DII+institutional+investors+flows+India&hl=en-IN&gl=IN&ceid=IN:en", category: "FII/DII" },
  { url: "https://news.google.com/rss/search?q=foreign+portfolio+investors+India+equity&hl=en-IN&gl=IN&ceid=IN:en", category: "FII/DII" },

  // ── Economy ──────────────────────────────────────────────────────────────
  { url: "https://economictimes.indiatimes.com/news/economy/rssfeeds/1373380680.cms", category: "Economy", fallbackSource: "ET Economy" },
  { url: "https://www.livemint.com/rss/economy",                          category: "Economy", fallbackSource: "Livemint" },
  { url: "https://www.business-standard.com/rss/economy-policy-102.rss",  category: "Economy", fallbackSource: "Business Standard" },
  { url: "https://news.google.com/rss/search?q=India+GDP+inflation+CPI+economy&hl=en-IN&gl=IN&ceid=IN:en", category: "Economy" },

  // ── Global Markets ───────────────────────────────────────────────────────
  { url: "https://news.google.com/rss/search?q=US+Federal+Reserve+Wall+Street+global+markets&hl=en-IN&gl=IN&ceid=IN:en", category: "Global" },
  { url: "https://news.google.com/rss/search?q=Nasdaq+S%26P500+Dow+Jones+global+recession&hl=en-IN&gl=IN&ceid=IN:en", category: "Global" },
  { url: "https://www.livemint.com/rss/world",                            category: "Global", fallbackSource: "Livemint" },
  { url: "https://economictimes.indiatimes.com/markets/forex/rssfeeds/72abortnews.cms", category: "Global", fallbackSource: "ET Forex" },

  // ── IPO & Primary Market ─────────────────────────────────────────────────
  { url: "https://news.google.com/rss/search?q=IPO+listing+India+NSE+BSE+2026&hl=en-IN&gl=IN&ceid=IN:en", category: "IPO" },
  { url: "https://economictimes.indiatimes.com/markets/ipos/rssfeeds/2148801.cms", category: "IPO", fallbackSource: "ET IPO" },

  // ── Commodities & Forex ──────────────────────────────────────────────────
  { url: "https://news.google.com/rss/search?q=gold+silver+crude+oil+commodity+India&hl=en-IN&gl=IN&ceid=IN:en", category: "Commodities" },
  { url: "https://www.moneycontrol.com/rss/commodities.xml",              category: "Commodities", fallbackSource: "Moneycontrol" },
];

// ── XML parser ───────────────────────────────────────────────────────────────

function parseXMLItems(xml: string, category: string, fallbackSource?: string): NewsItem[] {
  const items: NewsItem[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];

    // Title — CDATA or plain
    const titleMatch = block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/) ??
                       block.match(/<title>([\s\S]*?)<\/title>/);
    const title = (titleMatch?.[1] ?? "").replace(/<[^>]*>/g, "").trim();
    if (!title) continue;

    // Link — handle both <link>url</link> and <link/>url patterns
    const linkMatch = block.match(/<link><!\[CDATA\[([\s\S]*?)\]\]><\/link>/) ??
                      block.match(/<link>([\s\S]*?)<\/link>/) ??
                      block.match(/<link\/>\s*([\S]+)/);
    const link = (linkMatch?.[1] ?? "").trim();

    // Date
    const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] ?? "").trim();

    // Source
    const sourceMatch = block.match(/<source[^>]*>([\s\S]*?)<\/source>/);
    const source = (sourceMatch?.[1] ?? fallbackSource ?? "News").replace(/<[^>]*>/g, "").trim();

    // Description
    const descMatch = block.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/) ??
                      block.match(/<description>([\s\S]*?)<\/description>/);
    // Decode HTML entities first, then strip any HTML tags, then clean up
    const rawDesc = (descMatch?.[1] ?? "")
      .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ");
    const description = rawDesc.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().slice(0, 300);

    items.push({ title, link, source, pubDate, description, category });
  }

  return items;
}

// ── API Route ────────────────────────────────────────────────────────────────

/**
 * GET /api/news?category=all
 *
 * Fetches market news from 25+ RSS feeds across multiple sources:
 * Moneycontrol, Economic Times, Livemint, Business Standard, NDTV Profit,
 * Google News (curated queries), and more.
 *
 * Categories: Market, Options, RBI, FII/DII, Economy, Global, IPO, Commodities
 */
export async function GET(req: NextRequest) {
  try {
    const categoryFilter = req.nextUrl.searchParams.get("category") ?? "all";

    const feedsToFetch = categoryFilter === "all"
      ? FEEDS
      : FEEDS.filter(f => f.category.toLowerCase() === categoryFilter.toLowerCase());

    // Fetch all feeds in parallel (with 8s timeout per feed)
    const results = await Promise.allSettled(
      feedsToFetch.map(async feed => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        try {
          const res = await fetch(feed.url, {
            signal: controller.signal,
            next: { revalidate: 300 }, // Cache 5 min
            headers: {
              "User-Agent": "Mozilla/5.0 (compatible; ThiranAlgo/2.0; +https://thiranalgo.com)",
              "Accept": "application/rss+xml, application/xml, text/xml, */*",
            },
          });
          if (!res.ok) return [];
          const xml = await res.text();
          return parseXMLItems(xml, feed.category, feed.fallbackSource);
        } catch {
          return []; // feed down — skip silently
        } finally {
          clearTimeout(timeout);
        }
      })
    );

    let allNews: NewsItem[] = [];
    let sourcesReached = 0;

    for (const r of results) {
      if (r.status === "fulfilled" && r.value.length > 0) {
        allNews.push(...r.value);
        sourcesReached++;
      }
    }

    // Deduplicate by title (first 60 chars lowercase)
    const seen = new Set<string>();
    allNews = allNews.filter(n => {
      const key = n.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Sort by date (newest first)
    allNews.sort((a, b) => {
      const da = new Date(b.pubDate).getTime();
      const db = new Date(a.pubDate).getTime();
      // If dates are invalid, push to end
      if (isNaN(da)) return -1;
      if (isNaN(db)) return 1;
      return da - db;
    });

    // Collect unique sources for stats
    const sources = Array.from(new Set(allNews.map(n => n.source)));

    return NextResponse.json({
      news: allNews.slice(0, 150),
      meta: {
        total:          allNews.length,
        sourcesReached,
        totalFeeds:     feedsToFetch.length,
        uniqueSources:  sources,
        fetchedAt:      new Date().toISOString(),
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to fetch news";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
