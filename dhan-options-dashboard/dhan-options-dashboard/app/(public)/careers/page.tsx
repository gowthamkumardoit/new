import { Briefcase, MapPin, Clock, ArrowRight, Heart, Zap, Users, Globe } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const PERKS = [
  { icon: Zap,   title: "Work on Hard Problems",    desc: "Real-time systems, algorithmic execution, and financial data at scale. Every day is technically interesting." },
  { icon: Heart, title: "Trader-First Culture",     desc: "Half our team actively trades. We understand the product because we use it ourselves on live capital."       },
  { icon: Globe, title: "Remote-First",             desc: "Work from anywhere in India. We have team members in Chennai, Mumbai, Bengaluru, and Hyderabad."             },
  { icon: Users, title: "Small & High-Ownership",  desc: "A small, senior team where your work ships fast and you can see its impact on real trading outcomes."         },
];

type Tag = "Engineering" | "Product" | "Finance" | "GTM";
const TAG_STYLE: Record<Tag, string> = {
  Engineering: "bg-primary/15 text-primary border-primary/20",
  Product:     "bg-violet-500/15 text-violet-400 border-violet-500/20",
  Finance:     "bg-amber-500/15 text-amber-400 border-amber-500/20",
  GTM:         "bg-cyan-500/15 text-cyan-400 border-cyan-500/20",
};

const OPENINGS: {
  title: string;
  team: Tag;
  type: string;
  location: string;
  desc: string;
  requirements: string[];
}[] = [
  {
    title: "Senior Full-Stack Engineer",
    team: "Engineering",
    type: "Full-time",
    location: "Remote (India)",
    desc: "Own the core trading dashboard and API layer. Build real-time WebSocket pipelines, options analytics, and order management features that traders rely on every day.",
    requirements: [
      "4+ years with React/Next.js and Node.js/TypeScript",
      "Experience with real-time data (WebSockets, SSE, or similar)",
      "Familiarity with financial markets or trading platforms is a strong plus",
      "Comfort with Firebase/Firestore or similar cloud-native databases",
    ],
  },
  {
    title: "Quantitative Analyst / Strategy Developer",
    team: "Finance",
    type: "Full-time",
    location: "Remote (India)",
    desc: "Design, backtest, and productionise automated options strategies. Work directly with clients to translate their trading ideas into systematic rules that can be deployed on our platform.",
    requirements: [
      "Deep knowledge of NSE/BSE options markets (F&O)",
      "Experience backtesting systematic strategies in Python or similar",
      "Understanding of options Greeks, vol surfaces, and risk metrics",
      "NISM certification or equivalent professional experience preferred",
    ],
  },
  {
    title: "Product Designer (UI/UX)",
    team: "Product",
    type: "Full-time",
    location: "Remote (India)",
    desc: "Design clear, information-dense trading interfaces for professional users. You'll own everything from user research to high-fidelity Figma prototypes.",
    requirements: [
      "3+ years designing complex data-heavy applications",
      "Strong portfolio with financial or analytics products",
      "Proficiency in Figma; bonus if you can write basic React/CSS",
      "Obsession with information hierarchy and accessibility",
    ],
  },
  {
    title: "Growth & Partnerships Lead",
    team: "GTM",
    type: "Full-time",
    location: "Remote (India)",
    desc: "Drive user acquisition through partnerships with trading communities, prop desks, and content creators. Own the funnel from awareness to activation.",
    requirements: [
      "3+ years in growth, partnerships, or BD in a B2B SaaS context",
      "Personal network in the Indian trading community",
      "Strong analytical mindset — you define and measure your own KPIs",
      "Bonus: active options trader or trading educator",
    ],
  },
];

export default function CareersPage() {
  return (
    <div className="relative">
      <div className="absolute -top-20 left-0 h-[500px] w-[500px] orb-green opacity-12 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] relative z-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <Briefcase className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Join the Team</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">
              Build the future of{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">
                algo trading
              </span>
            </h1>
            <p className="text-base text-white/40 leading-relaxed">
              We're a small, ambitious team building tools that serious options traders
              actually use on live capital. If you care deeply about technical excellence
              and financial markets, we'd love to talk.
            </p>
          </div>
        </div>
      </section>

      {/* Perks */}
      <section className="py-16 border-b border-white/[0.05]">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-xl font-bold text-white mb-8">Why ThiranAlgo</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {PERKS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 hover:border-white/[0.12] transition-all">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-primary/12">
                  <Icon className="h-4.5 w-4.5 text-primary" />
                </div>
                <h3 className="text-sm font-bold text-white mb-1.5">{title}</h3>
                <p className="text-xs text-white/45 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Openings */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-6">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl font-bold text-white">Open Positions</h2>
            <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">
              {OPENINGS.length} openings
            </span>
          </div>
          <div className="space-y-5">
            {OPENINGS.map(job => (
              <div key={job.title} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 hover:border-white/[0.15] hover:bg-white/[0.04] transition-all">
                <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className={cn("rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider", TAG_STYLE[job.team])}>
                        {job.team}
                      </span>
                      <div className="flex items-center gap-1 text-white/35 text-xs">
                        <Clock className="h-3 w-3" /> {job.type}
                      </div>
                      <div className="flex items-center gap-1 text-white/35 text-xs">
                        <MapPin className="h-3 w-3" /> {job.location}
                      </div>
                    </div>
                    <h3 className="text-base font-bold text-white">{job.title}</h3>
                  </div>
                  <Link href="/contact"
                    className="shrink-0 flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 transition-all"
                    style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
                    Apply <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <p className="text-sm text-white/50 mb-4 leading-relaxed">{job.desc}</p>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Requirements</p>
                  <ul className="space-y-1.5">
                    {job.requirements.map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-white/45">
                        <span className="mt-1.5 h-1 w-1 rounded-full bg-primary/60 shrink-0" />
                        {r}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Spontaneous application */}
      <section className="py-16 border-t border-white/[0.05]">
        <div className="mx-auto max-w-xl px-6 text-center">
          <h3 className="text-xl font-bold text-white mb-2">Don't see a fit?</h3>
          <p className="text-sm text-white/40 mb-6">
            We're always open to exceptional people. Send us your background and tell us
            how you'd like to contribute.
          </p>
          <Link href="/contact"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 transition-all"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            Get in Touch <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
