"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import {
  Newspaper, RefreshCw, Search, ExternalLink, Clock,
  TrendingUp, Globe, Landmark, BarChart3, IndianRupee,
  Bookmark, Zap, Star, Gem, Rss,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────

interface NewsItem {
  title:       string;
  link:        string;
  source:      string;
  pubDate:     string;
  description: string;
  category:    string;
}

interface NewsMeta {
  total:          number;
  sourcesReached: number;
  totalFeeds:     number;
  uniqueSources:  string[];
  fetchedAt:      string;
}

type Category = "all" | "Market" | "Options" | "RBI" | "FII/DII" | "Economy" | "Global" | "IPO" | "Commodities";

const CATEGORIES: { key: Category; label: string; icon: typeof Globe }[] = [
  { key: "all",         label: "All News",     icon: Newspaper },
  { key: "Market",      label: "Market",       icon: TrendingUp },
  { key: "Options",     label: "Options",      icon: Zap },
  { key: "RBI",         label: "RBI",          icon: Landmark },
  { key: "FII/DII",     label: "FII/DII",      icon: BarChart3 },
  { key: "Economy",     label: "Economy",      icon: IndianRupee },
  { key: "Global",      label: "Global",       icon: Globe },
  { key: "IPO",         label: "IPO",          icon: Star },
  { key: "Commodities", label: "Commodities",  icon: Gem },
];

const CAT_COLORS: Record<string, string> = {
  Market:      "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
  Options:     "bg-blue-500/15 text-blue-400 border-blue-500/20",
  RBI:         "bg-violet-500/15 text-violet-400 border-violet-500/20",
  "FII/DII":   "bg-amber-500/15 text-amber-400 border-amber-500/20",
  Economy:     "bg-pink-500/15 text-pink-400 border-pink-500/20",
  Global:      "bg-cyan-500/15 text-cyan-400 border-cyan-500/20",
  IPO:         "bg-orange-500/15 text-orange-400 border-orange-500/20",
  Commodities: "bg-yellow-500/15 text-yellow-400 border-yellow-500/20",
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function getSourceInitials(source: string): string {
  return source.split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();
}

function getSourceColor(source: string): string {
  const colors = [
    "bg-emerald-500/20 text-emerald-400",
    "bg-blue-500/20 text-blue-400",
    "bg-violet-500/20 text-violet-400",
    "bg-amber-500/20 text-amber-400",
    "bg-pink-500/20 text-pink-400",
    "bg-cyan-500/20 text-cyan-400",
    "bg-red-500/20 text-red-400",
    "bg-indigo-500/20 text-indigo-400",
  ];
  const hash = source.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

// ── Main Page ────────────────────────────────────────────────────────────────

export default function NewsPage() {
  const [news, setNews]           = useState<NewsItem[]>([]);
  const [meta, setMeta]           = useState<NewsMeta | null>(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [category, setCategory]   = useState<Category>("all");
  const [search, setSearch]       = useState("");
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [showBookmarked, setShowBookmarked] = useState(false);
  const [lastFetched, setLastFetched] = useState<Date | null>(null);

  const fetchNews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/news?category=all");
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setNews(data.news ?? []);
      setMeta(data.meta ?? null);
      setLastFetched(new Date());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to fetch news");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchNews(); }, [fetchNews]);

  // Auto-refresh every 5 min
  useEffect(() => {
    const id = setInterval(fetchNews, 300_000);
    return () => clearInterval(id);
  }, [fetchNews]);

  function toggleBookmark(title: string) {
    setBookmarks(prev => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title);
      else next.add(title);
      return next;
    });
  }

  // Filter
  const filtered = news
    .filter(n => category === "all" || n.category === category)
    .filter(n => {
      if (showBookmarked && !bookmarks.has(n.title)) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return n.title.toLowerCase().includes(q) || n.source.toLowerCase().includes(q) || n.description.toLowerCase().includes(q);
    });

  // Featured (top 3 from first results)
  const featured = filtered.slice(0, 3);
  const rest     = filtered.slice(3);

  // Category counts
  const catCounts: Record<string, number> = {};
  news.forEach(n => { catCounts[n.category] = (catCounts[n.category] ?? 0) + 1; });

  return (
    <div className="p-6 space-y-5 min-h-full grid-pattern">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Newspaper className="h-5 w-5 text-primary" />
            Market News
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Live market news from NSE, BSE, RBI, global markets & more
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastFetched && <span className="text-[11px] text-muted-foreground">Updated {lastFetched.toLocaleTimeString("en-IN")}</span>}
          <button onClick={fetchNews} disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-border/50 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-all disabled:opacity-40">
            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} /> Refresh
          </button>
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {CATEGORIES.map(c => {
          const Icon = c.icon;
          const count = c.key === "all" ? news.length : (catCounts[c.key] ?? 0);
          return (
            <button key={c.key} onClick={() => setCategory(c.key)}
              className={cn(
                "flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium border transition-all",
                category === c.key ? "bg-primary/15 text-primary border-primary/30" : "border-border/40 text-muted-foreground hover:text-foreground bg-card",
              )}>
              <Icon className="h-3.5 w-3.5" />
              {c.label}
              <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-bold",
                category === c.key ? "bg-primary/20 text-primary" : "bg-white/10 text-muted-foreground")}>{count}</span>
            </button>
          );
        })}

        {/* Bookmarks toggle */}
        <button onClick={() => setShowBookmarked(!showBookmarked)}
          className={cn("flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium border transition-all ml-auto",
            showBookmarked ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "border-border/40 text-muted-foreground bg-card hover:text-foreground")}>
          <Bookmark className="h-3.5 w-3.5" />
          Saved ({bookmarks.size})
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search news by title, source, keywords..."
          className="w-full rounded-xl border border-border/50 bg-card pl-10 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/25 transition-all" />
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-5 py-4 flex items-center gap-3">
          <Zap className="h-5 w-5 text-rose-400 shrink-0" />
          <p className="text-sm text-rose-400">{error}</p>
        </div>
      )}

      {/* Loading */}
      {loading && news.length === 0 && (
        <div className="flex justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-xs text-muted-foreground">Fetching latest market news...</p>
          </div>
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20">
          <Newspaper className="h-12 w-12 text-muted-foreground/20 mb-4" />
          <p className="text-base text-muted-foreground mb-1">No news found</p>
          <p className="text-xs text-muted-foreground/60">
            {search ? "Try different keywords" : showBookmarked ? "No bookmarked articles yet" : "News will appear here shortly"}
          </p>
        </div>
      )}

      {filtered.length > 0 && (
        <>
          {/* ── Featured Cards (Top 3) ────────────────────────────────────── */}
          {!showBookmarked && !search && featured.length >= 3 && (
            <div className="grid md:grid-cols-3 gap-4">
              {featured.map((n, i) => {
                const catColor = CAT_COLORS[n.category] ?? "bg-white/10 text-white/50 border-white/15";
                const isBookmarked = bookmarks.has(n.title);
                return (
                  <div key={`feat-${i}`} className={cn(
                    "rounded-2xl border border-border/50 bg-card p-5 flex flex-col transition-all hover:border-border/80",
                    i === 0 && "md:col-span-2 md:row-span-1",
                  )}>
                    {/* Category + time */}
                    <div className="flex items-center gap-2 mb-3">
                      <span className={cn("rounded-full border px-2.5 py-0.5 text-[9px] font-bold uppercase", catColor)}>
                        {n.category}
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground ml-auto">
                        <Clock className="h-3 w-3" />
                        {timeAgo(n.pubDate)}
                      </span>
                    </div>

                    {/* Title */}
                    <a href={n.link} target="_blank" rel="noopener noreferrer"
                      className="text-base font-bold text-foreground hover:text-primary transition-colors leading-snug mb-2 line-clamp-2">
                      {n.title}
                    </a>

                    {/* Description */}
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3 mb-4 flex-1">
                      {n.description}
                    </p>

                    {/* Footer */}
                    <div className="flex items-center justify-between pt-3 border-t border-border/30">
                      <div className="flex items-center gap-2">
                        <div className={cn("h-6 w-6 rounded-md flex items-center justify-center text-[8px] font-bold", getSourceColor(n.source))}>
                          {getSourceInitials(n.source)}
                        </div>
                        <span className="text-[11px] text-muted-foreground">{n.source}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => toggleBookmark(n.title)}
                          className={cn("rounded-lg p-1.5 transition-all",
                            isBookmarked ? "text-amber-400" : "text-muted-foreground/40 hover:text-foreground")}>
                          <Bookmark className={cn("h-3.5 w-3.5", isBookmarked && "fill-current")} />
                        </button>
                        <a href={n.link} target="_blank" rel="noopener noreferrer"
                          className="rounded-lg p-1.5 text-muted-foreground/40 hover:text-foreground transition-all">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── News List ──────────────────────────────────────────────────── */}
          <div className="space-y-2">
            {(showBookmarked || search ? filtered : rest).map((n, i) => {
              const catColor = CAT_COLORS[n.category] ?? "bg-white/10 text-white/50 border-white/15";
              const isBookmarked = bookmarks.has(n.title);
              return (
                <div key={`news-${i}`} className="rounded-xl border border-border/40 bg-card hover:border-border/70 transition-all">
                  <div className="flex items-start gap-4 p-4">
                    {/* Source avatar */}
                    <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0", getSourceColor(n.source))}>
                      {getSourceInitials(n.source)}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-medium text-muted-foreground">{n.source}</span>
                        <span className="text-muted-foreground/30">·</span>
                        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Clock className="h-2.5 w-2.5" />
                          {timeAgo(n.pubDate)}
                        </span>
                        <span className={cn("rounded-full border px-2 py-0.5 text-[8px] font-bold uppercase", catColor)}>
                          {n.category}
                        </span>
                      </div>

                      <a href={n.link} target="_blank" rel="noopener noreferrer"
                        className="text-sm font-semibold text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug">
                        {n.title}
                      </a>

                      {n.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{n.description}</p>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button onClick={() => toggleBookmark(n.title)}
                        className={cn("rounded-lg p-1.5 transition-all",
                          isBookmarked ? "text-amber-400" : "text-muted-foreground/30 hover:text-foreground")}>
                        <Bookmark className={cn("h-4 w-4", isBookmarked && "fill-current")} />
                      </button>
                      <a href={n.link} target="_blank" rel="noopener noreferrer"
                        className="rounded-lg p-1.5 text-muted-foreground/30 hover:text-foreground transition-all">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Results count + sources info */}
          <div className="rounded-2xl border border-border/40 bg-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Rss className="h-3.5 w-3.5 text-primary/60" />
                <span className="text-xs text-muted-foreground">
                  {filtered.length} articles from {meta?.sourcesReached ?? 0}/{meta?.totalFeeds ?? 0} feeds
                </span>
              </div>
              <span className="text-[10px] text-muted-foreground/50">Auto-refreshes every 5 min</span>
            </div>
            {meta?.uniqueSources && meta.uniqueSources.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {meta.uniqueSources.slice(0, 20).map(s => (
                  <span key={s} className="rounded-full border border-border/30 bg-background/50 px-2.5 py-0.5 text-[9px] text-muted-foreground font-medium">
                    {s}
                  </span>
                ))}
                {meta.uniqueSources.length > 20 && (
                  <span className="text-[9px] text-muted-foreground/50">+{meta.uniqueSources.length - 20} more</span>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
