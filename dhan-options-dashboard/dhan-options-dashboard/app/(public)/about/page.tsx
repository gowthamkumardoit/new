import { Users, Target, Zap, Shield, Heart, Globe, ArrowRight } from "lucide-react";
import Link from "next/link";

const VALUES = [
  { icon: Target,  title: "Precision",    desc: "Every trade decision is backed by data, not emotion. We build tools that execute with institutional-grade accuracy."     },
  { icon: Shield,  title: "Trust",         desc: "Your credentials and capital are treated with the highest security standards. AES-256 encryption, always."              },
  { icon: Zap,     title: "Speed",         desc: "Markets move in milliseconds. Our platform is engineered for sub-second execution so you never miss an entry."          },
  { icon: Heart,   title: "Trader-First",  desc: "Every feature we ship is driven by real trader feedback. We dogfood our own platform on live markets every day."        },
  { icon: Users,   title: "Community",     desc: "A growing network of professional options traders who share strategies, insights, and market intelligence."              },
  { icon: Globe,   title: "Accessibility", desc: "Institutional-grade tools shouldn't be reserved for hedge funds. We make them accessible to every serious trader."      },
];

const TEAM = [
  { name: "Karthik Rajan",     role: "Co-Founder & CEO",      initials: "KR", bg: "bg-primary/20 text-primary",       bio: "10+ years in quantitative finance. Former VP of Derivatives at a leading Indian brokerage." },
  { name: "Meera Subramaniam", role: "Co-Founder & CTO",      initials: "MS", bg: "bg-violet-500/20 text-violet-400", bio: "Ex-Google SWE. Passionate about high-frequency systems and real-time data pipelines."          },
  { name: "Arun Venkatesan",   role: "Head of Product",       initials: "AV", bg: "bg-amber-500/20 text-amber-400",   bio: "Product leader with 8 years experience building fintech SaaS for retail and institutional traders." },
  { name: "Divya Krishnan",    role: "Lead Options Strategist",initials: "DK", bg: "bg-cyan-500/20 text-cyan-400",    bio: "Certified options trader with a decade of live NIFTY & BankNIFTY trading experience."             },
];

const MILESTONES = [
  { year: "2023", event: "Founded in Chennai with a vision to democratize algorithmic options trading in India." },
  { year: "Early 2024", event: "Launched private beta with 20 traders. First live strategy deployed on NIFTY options." },
  { year: "Mid 2024", event: "Reached 100 active traders. Introduced multi-account management and backtesting engine." },
  { year: "Late 2024", event: "Series A funding secured. Launched Professional tier with advanced risk controls." },
  { year: "2025", event: "500+ traders. ₹50Cr+ monthly volume managed. Enterprise tier launched for prop desks." },
];

export default function AboutPage() {
  return (
    <div className="relative overflow-hidden">
      {/* Background orbs */}
      <div className="absolute -top-40 left-0 h-[600px] w-[600px] orb-green opacity-15 pointer-events-none" />
      <div className="absolute top-1/2 right-0 h-[500px] w-[500px] orb-indigo opacity-10 pointer-events-none" />

      {/* ── HERO ── */}
      <section className="relative py-24 border-b border-white/[0.05]">
        <div className="mx-auto max-w-4xl px-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-6">
            <Users className="h-3.5 w-3.5 text-primary" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Our Story</span>
          </div>
          <h1 className="text-5xl lg:text-6xl font-extrabold tracking-tight mb-6">
            We trade.{" "}
            <span className="bg-gradient-to-r from-primary via-emerald-300 to-cyan-300 bg-clip-text text-transparent">
              Then we build.
            </span>
          </h1>
          <p className="text-lg text-white/45 leading-relaxed max-w-2xl mx-auto">
            ThiranAlgo was born from frustration. As active NIFTY options traders, we were duct-taping
            spreadsheets, API scripts, and manual dashboards together just to manage a few accounts.
            We decided to build the platform we always wanted.
          </p>
        </div>
      </section>

      {/* ── MISSION ── */}
      <section className="py-20 border-b border-white/[0.05]">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight mb-5">
                Our{" "}
                <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">Mission</span>
              </h2>
              <p className="text-base text-white/45 leading-relaxed mb-6">
                To give every serious Indian options trader access to the same algorithmic tools,
                risk management systems, and execution infrastructure that was once reserved for
                institutional desks and hedge funds.
              </p>
              <p className="text-base text-white/45 leading-relaxed">
                We believe that strategy, discipline, and the right technology — not just capital — should
                determine who succeeds in the markets. ThiranAlgo is our answer to leveling that playing field.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Founded",           val: "2023"   },
                { label: "Active Traders",    val: "500+"   },
                { label: "Volume Managed",    val: "₹50Cr+" },
                { label: "Strategies Deployed",val: "2,400+" },
              ].map(s => (
                <div key={s.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 text-center">
                  <p className="font-mono text-3xl font-extrabold text-primary mb-1">{s.val}</p>
                  <p className="text-xs text-white/40">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── VALUES ── */}
      <section className="py-20 border-b border-white/[0.05]">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight mb-4">
              What we{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">stand for</span>
            </h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {VALUES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 hover:bg-white/[0.04] hover:border-white/[0.12] transition-all">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/12">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="text-base font-bold text-white mb-2">{title}</h3>
                <p className="text-sm text-white/45 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TEAM ── */}
      <section className="py-20 border-b border-white/[0.05]">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl lg:text-4xl font-extrabold tracking-tight mb-4">
              Meet the{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">team</span>
            </h2>
            <p className="text-base text-white/40 max-w-xl mx-auto">
              Traders, engineers, and product thinkers who live and breathe options markets.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {TEAM.map(m => (
              <div key={m.name} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-6 text-center hover:border-white/[0.12] transition-all">
                <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl text-xl font-extrabold ${m.bg}`}>
                  {m.initials}
                </div>
                <h3 className="text-sm font-bold text-white mb-0.5">{m.name}</h3>
                <p className="text-[11px] text-primary mb-3 font-semibold">{m.role}</p>
                <p className="text-xs text-white/40 leading-snug">{m.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TIMELINE ── */}
      <section className="py-20 border-b border-white/[0.05]">
        <div className="mx-auto max-w-3xl px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-extrabold tracking-tight mb-4">
              Our{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">journey</span>
            </h2>
          </div>
          <div className="relative space-y-8 before:absolute before:inset-y-0 before:left-[7.5px] before:w-px before:bg-white/[0.08]">
            {MILESTONES.map((m, i) => (
              <div key={i} className="relative pl-8 flex items-start gap-4">
                <div className="absolute left-0 top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-primary/50 bg-primary/20 shrink-0">
                  <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-primary mb-1">{m.year}</p>
                  <p className="text-sm text-white/55 leading-relaxed">{m.event}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-20">
        <div className="mx-auto max-w-2xl px-6 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight mb-4">
            Ready to join the{" "}
            <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">movement?</span>
          </h2>
          <p className="text-base text-white/40 mb-8">
            500+ professional traders are already automating their options strategies with ThiranAlgo.
          </p>
          <Link href="/login"
            className="inline-flex items-center gap-2 rounded-2xl px-8 py-4 text-sm font-bold text-white hover:shadow-xl hover:shadow-primary/20 hover:-translate-y-0.5 transition-all"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            Start Free Trial <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
