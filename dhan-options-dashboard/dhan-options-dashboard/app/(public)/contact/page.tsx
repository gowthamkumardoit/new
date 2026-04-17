"use client";

import { useState } from "react";
import { Mail, MessageSquare, Clock, CheckCircle2, ArrowRight, MapPin, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

const TOPICS = [
  "General Enquiry",
  "Technical Support",
  "Billing & Plans",
  "Feature Request",
  "Partnership / Enterprise",
  "Bug Report",
];

const CONTACT_CARDS = [
  {
    icon: Mail,
    title: "Email Us",
    value: "support@thiranalgo.com",
    note: "We reply within 4 business hours",
    color: "bg-primary/15 text-primary",
  },
  {
    icon: MessageSquare,
    title: "Live Chat",
    value: "Available in-app",
    note: "Mon – Fri, 9 AM – 6 PM IST",
    color: "bg-violet-500/15 text-violet-400",
  },
  {
    icon: Clock,
    title: "Response Time",
    value: "< 4 hours",
    note: "On business days (IST)",
    color: "bg-amber-500/15 text-amber-400",
  },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", topic: "", message: "" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const inputClass = cn(
    "w-full rounded-xl border border-white/[0.09] bg-white/[0.04] px-4 py-3",
    "text-sm text-white placeholder:text-white/22",
    "focus:outline-none focus:border-primary/45 focus:bg-primary/[0.03] focus:ring-1 focus:ring-primary/20",
    "transition-all duration-200",
  );

  return (
    <div className="relative">
      <div className="absolute -top-20 right-0 h-[500px] w-[500px] orb-green opacity-10 pointer-events-none" />

      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] relative z-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
              <MessageSquare className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Get in Touch</span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">
              We're here to{" "}
              <span className="bg-gradient-to-r from-primary to-emerald-300 bg-clip-text text-transparent">help</span>
            </h1>
            <p className="text-base text-white/40 leading-relaxed">
              Have a question about the platform, a feature request, or a bug to report?
              Our team typically responds within 4 hours on business days.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid lg:grid-cols-[1fr_340px] gap-14">

          {/* Contact form */}
          <div>
            {submitted ? (
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.06] p-10 text-center">
                <CheckCircle2 className="mx-auto h-14 w-14 text-primary mb-5" />
                <h2 className="text-2xl font-bold text-white mb-2">Message Received!</h2>
                <p className="text-sm text-white/50 mb-6">
                  Thanks for reaching out. We'll get back to you at <strong className="text-white">{form.email}</strong> within 4 business hours.
                </p>
                <button
                  onClick={() => { setSubmitted(false); setForm({ name: "", email: "", topic: "", message: "" }); }}
                  className="text-sm text-primary underline underline-offset-2 hover:text-primary/80 transition-colors">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid sm:grid-cols-2 gap-5">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-white/35">Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Arjun Mehta"
                      value={form.name}
                      onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-white/35">Email Address</label>
                    <input
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-white/35">Topic</label>
                  <select
                    required
                    value={form.topic}
                    onChange={e => setForm(f => ({ ...f, topic: e.target.value }))}
                    className={cn(inputClass, "appearance-none")}
                  >
                    <option value="" disabled>Select a topic…</option>
                    {TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-white/35">Message</label>
                  <textarea
                    required
                    rows={6}
                    placeholder="Tell us how we can help you…"
                    value={form.message}
                    onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                    className={cn(inputClass, "resize-none")}
                  />
                </div>

                <button
                  type="submit"
                  className="group relative w-full overflow-hidden rounded-xl py-3.5 text-sm font-bold text-white transition-all hover:shadow-xl hover:shadow-primary/20 hover:-translate-y-0.5"
                  style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
                  <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-600 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  <span className="relative flex items-center justify-center gap-2">
                    Send Message <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Sidebar info */}
          <div className="space-y-5 lg:sticky lg:top-24 self-start">
            {CONTACT_CARDS.map(({ icon: Icon, title, value, note, color }) => (
              <div key={title} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
                <div className={cn("mb-3 flex h-9 w-9 items-center justify-center rounded-xl", color.split(" ")[0])}>
                  <Icon className={cn("h-4.5 w-4.5", color.split(" ")[1])} />
                </div>
                <p className="text-xs font-bold uppercase tracking-widest text-white/35 mb-0.5">{title}</p>
                <p className="text-sm font-semibold text-white">{value}</p>
                <p className="text-xs text-white/35 mt-1">{note}</p>
              </div>
            ))}

            {/* Office note */}
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
              <div className="flex items-start gap-3">
                <MapPin className="h-4.5 w-4.5 text-white/30 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-white mb-0.5">Headquartered in Chennai</p>
                  <p className="text-xs text-white/35 leading-relaxed">
                    Tamil Nadu, India. Remote team across Mumbai, Bengaluru, and Hyderabad.
                  </p>
                </div>
              </div>
            </div>

            {/* Enterprise note */}
            <div className="rounded-2xl border border-violet-500/20 bg-violet-500/[0.04] p-5">
              <p className="text-sm font-bold text-violet-400 mb-1">Enterprise / Prop Desk?</p>
              <p className="text-xs text-white/45 leading-relaxed mb-3">
                Looking for white-label, dedicated infrastructure, or a custom integration?
                Let's talk about our Enterprise tier.
              </p>
              <a href="mailto:enterprise@thiranalgo.com"
                className="text-xs font-semibold text-violet-400 underline underline-offset-2 hover:text-violet-300 transition-colors">
                enterprise@thiranalgo.com
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
