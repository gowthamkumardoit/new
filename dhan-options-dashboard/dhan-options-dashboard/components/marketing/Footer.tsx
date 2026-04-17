import Link from "next/link";
import { Activity } from "lucide-react";

const FOOTER_LINKS = {
  Product: [
    { label: "Features",   href: "/#features" },
    { label: "Pricing",    href: "/#pricing"  },
    { label: "Changelog",  href: "/changelog" },
    { label: "Roadmap",    href: "/roadmap"   },
  ],
  Resources: [
    { label: "Documentation", href: "/docs"           },
    { label: "API Reference",  href: "/api-reference" },
    { label: "Tutorials",      href: "/tutorials"     },
    { label: "Blog",           href: "/blog"          },
  ],
  Company: [
    { label: "About",          href: "/about"   },
    { label: "Careers",        href: "/careers" },
    { label: "Contact",        href: "/contact" },
    { label: "Privacy Policy", href: "/privacy" },
  ],
};

export function MarketingFooter() {
  return (
    <footer className="border-t border-white/[0.06]" style={{ background: "#050a14" }}>
      <div className="mx-auto max-w-7xl px-6 py-14">
        <div className="grid md:grid-cols-5 gap-10 mb-12">
          {/* Brand */}
          <div className="md:col-span-2">
            <Link href="/" className="flex items-center gap-3 mb-4 group w-fit">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 group-hover:border-primary/50 transition-colors">
                <span className="text-base font-extrabold text-primary">T</span>
              </div>
              <span className="text-base font-extrabold text-white">
                Thiran<span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Algo</span>
              </span>
            </Link>
            <p className="text-sm text-white/35 leading-relaxed max-w-xs">
              Professional algorithmic options trading platform for serious traders.
              Deploy, automate, and scale your strategies with confidence.
            </p>
          </div>

          {/* Link columns */}
          {Object.entries(FOOTER_LINKS).map(([heading, links]) => (
            <div key={heading}>
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-white/35 mb-4">
                {heading}
              </h4>
              <ul className="space-y-2.5">
                {links.map(({ label, href }) => (
                  <li key={label}>
                    <Link href={href}
                      className="text-sm text-white/45 hover:text-white transition-colors">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 border-t border-white/[0.06]">
          <p className="text-xs text-white/25">
            © {new Date().getFullYear()} ThiranAlgo. All rights reserved. Built for NSE/BSE options traders.
          </p>
          <div className="flex items-center gap-2">
            <Activity className="h-3 w-3 text-primary/60 animate-pulse" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-white/20">
              All Systems Operational
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
