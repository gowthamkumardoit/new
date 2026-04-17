"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Features",     href: "/#features"     },
  { label: "How it Works", href: "/#how-it-works"  },
  { label: "Pricing",      href: "/#pricing"       },
  { label: "Blog",         href: "/blog"           },
];

export function MarketingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen]         = useState(false);
  const pathname                = usePathname();

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  return (
    <nav className={cn(
      "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
      scrolled
        ? "border-b border-white/[0.07] bg-[#070c18]/90 backdrop-blur-2xl shadow-xl shadow-black/30"
        : "bg-transparent",
    )}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 group-hover:border-primary/50 transition-colors">
            <span className="text-base font-extrabold text-primary">T</span>
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary blur-[2px] opacity-70" />
          </div>
          <span className="text-[15px] font-extrabold tracking-tight text-white">
            Thiran<span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Algo</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1">
          {NAV_LINKS.map(l => (
            <a key={l.href} href={l.href}
              className={cn(
                "rounded-lg px-4 py-2 text-sm transition-all",
                pathname === l.href.replace("/#", "") || (l.href.startsWith("/") && !l.href.startsWith("/#") && pathname === l.href)
                  ? "text-white bg-white/[0.06]"
                  : "text-white/50 hover:text-white hover:bg-white/[0.05]",
              )}>
              {l.label}
            </a>
          ))}
        </div>

        {/* Desktop CTAs */}
        <div className="hidden md:flex items-center gap-3">
          <Link href="/login"
            className="rounded-xl border border-white/[0.1] px-4 py-2 text-sm font-medium text-white/70 hover:text-white hover:border-white/25 hover:bg-white/[0.04] transition-all">
            Sign In
          </Link>
          <Link href="/signup"
            className="group relative overflow-hidden rounded-xl px-5 py-2 text-sm font-bold text-white transition-all hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-500 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
            <span className="relative flex items-center gap-1.5">
              Get Started <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>
        </div>

        {/* Mobile toggle */}
        <button onClick={() => setOpen(!open)} className="md:hidden text-white/60 hover:text-white transition-colors">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden border-t border-white/[0.07] bg-[#070c18]/95 backdrop-blur-xl px-6 py-4 space-y-1">
          {NAV_LINKS.map(l => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)}
              className="block rounded-xl px-4 py-3 text-sm text-white/60 hover:text-white hover:bg-white/[0.05] transition-all">
              {l.label}
            </a>
          ))}
          <div className="pt-3 flex flex-col gap-2">
            <Link href="/login" onClick={() => setOpen(false)}
              className="block rounded-xl border border-white/[0.1] px-4 py-3 text-center text-sm text-white/70 hover:text-white transition-colors">
              Sign In
            </Link>
            <Link href="/signup" onClick={() => setOpen(false)}
              className="block rounded-xl px-4 py-3 text-center text-sm font-bold text-white"
              style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
              Get Started
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
}
