import { Shield, Mail, ArrowRight } from "lucide-react";
import Link from "next/link";

const SECTIONS = [
  {
    title: "1. Information We Collect",
    content: `We collect information you provide directly to us and information generated through your use of the platform.

**Account Information:** When you create an account, we collect your email address and password (hashed). We do not collect payment card numbers directly — payments are processed by our payment provider.

**Trading Credentials:** To connect your Dhan brokerage account, you provide an API access token and client ID. These are encrypted at rest using AES-256 encryption and are never stored in plaintext. They are decrypted only server-side at the time of API calls.

**Usage Data:** We collect log data including pages visited, features used, timestamps, IP address, and browser/device information. This helps us improve the platform and diagnose issues.

**Notifications & Settings:** Any preferences, risk parameters, strategy configurations, and notification settings you save are stored in our Firestore database.`,
  },
  {
    title: "2. How We Use Your Information",
    content: `We use the information we collect to:

- Provide, operate, and improve the ThiranAlgo platform
- Execute trading operations on your behalf through connected brokerage accounts
- Send you service notifications (trade confirmations, risk alerts, system messages)
- Respond to your support requests and communications
- Monitor for fraud, abuse, and security incidents
- Comply with applicable legal obligations

We do not use your trading data or credentials for any purpose other than executing the operations you explicitly configure within the platform.`,
  },
  {
    title: "3. Data Security",
    content: `Security is fundamental to our platform given the financial nature of the data we handle.

**Encryption:** All API tokens and credentials are encrypted using AES-256 before storage. Encryption keys are managed via Google Cloud KMS with strict access controls.

**Transmission:** All data in transit is protected by TLS 1.3. We enforce HTTPS across all endpoints.

**Access Controls:** Access to production systems is restricted to authorised engineers with multi-factor authentication. We conduct regular access reviews.

**Firestore Rules:** User data in Firestore is protected by security rules that ensure each user can only access their own data.

**Incident Response:** In the event of a security incident, we will notify affected users within 72 hours as required by applicable regulations.`,
  },
  {
    title: "4. Data Sharing",
    content: `We do not sell your personal data or trading information to third parties.

We share data only in the following limited circumstances:

**Service Providers:** We use third-party services to operate the platform, including Google Firebase (database and authentication), Google Cloud Platform (infrastructure), and Razorpay (payment processing). These providers are bound by data processing agreements.

**Brokerage Integration:** When you connect your Dhan account, your API credentials are used exclusively to make calls to Dhan's API on your behalf. We do not share your credentials or trade data with other parties.

**Legal Requirements:** We may disclose information when required by law, court order, or regulatory authority (such as SEBI). We will notify you of such requests unless legally prohibited.`,
  },
  {
    title: "5. Data Retention",
    content: `We retain your account data for as long as your account is active. When you delete your account:

- Your email and authentication data is deleted immediately
- Encrypted API credentials are permanently purged within 24 hours
- Trade logs and notification history are deleted within 30 days
- Anonymised, aggregated analytics data may be retained indefinitely

You can export your data at any time from the Settings → Data Management section of the platform.`,
  },
  {
    title: "6. Your Rights",
    content: `You have the following rights regarding your personal data:

**Access:** You can view all data we hold about you in the Settings section of the platform.

**Portability:** You can export your trade logs, settings, and account data as JSON from Settings → Data Management.

**Correction:** You can update your account information at any time via Settings.

**Deletion:** You can delete your account and all associated data by contacting support@thiranalgo.com. We will process deletion requests within 30 days.

**Objection:** You can opt out of non-essential communications at any time via your notification preferences.`,
  },
  {
    title: "7. Cookies",
    content: `We use minimal, essential cookies to operate the platform:

- **Session cookies:** Used to maintain your authenticated session. These expire when you sign out.
- **Preference cookies:** Store UI preferences such as sidebar state. These persist for 30 days.

We do not use advertising cookies, tracking pixels, or third-party analytics cookies that profile you across the web.`,
  },
  {
    title: "8. Children's Privacy",
    content: `ThiranAlgo is not directed at individuals under the age of 18. We do not knowingly collect personal data from minors. If we become aware that a minor has created an account, we will delete their data immediately. SEBI regulations require traders to be adults — we enforce this at registration.`,
  },
  {
    title: "9. Changes to This Policy",
    content: `We may update this Privacy Policy periodically. When we make material changes, we will:

- Post the updated policy with a new "Last Updated" date
- Send an email notification to all registered users
- Display a notice in the platform for 30 days

Continued use of the platform after changes take effect constitutes acceptance of the updated policy.`,
  },
  {
    title: "10. Contact Us",
    content: `For privacy-related questions, data requests, or concerns, please contact us at:

**Email:** privacy@thiranalgo.com
**Support Portal:** thiranalgo.com/contact
**Response Time:** We aim to respond to all privacy enquiries within 5 business days.

For data deletion requests, please include your registered email address and "Data Deletion Request" in the subject line.`,
  },
];

export default function PrivacyPage() {
  return (
    <div className="relative">
      {/* Header */}
      <section className="py-20 border-b border-white/[0.05] relative z-10">
        <div className="mx-auto max-w-4xl px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-4 py-1.5 mb-5">
            <Shield className="h-3.5 w-3.5 text-primary" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-white/55">Legal</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-4">Privacy Policy</h1>
          <div className="flex flex-wrap items-center gap-4 text-sm text-white/40">
            <span>Last Updated: April 1, 2025</span>
            <span className="text-white/15">·</span>
            <span>Effective: April 1, 2025</span>
            <span className="text-white/15">·</span>
            <span>Version 2.1</span>
          </div>
          <p className="text-base text-white/40 leading-relaxed mt-5 max-w-2xl">
            ThiranAlgo Technologies ("ThiranAlgo", "we", "our", "us") is committed to protecting
            your personal information and your right to privacy. This policy explains what data we collect,
            how we use it, and what rights you have over it.
          </p>
        </div>
      </section>

      {/* Content */}
      <section className="py-16">
        <div className="mx-auto max-w-4xl px-6">
          <div className="grid lg:grid-cols-[220px_1fr] gap-12">

            {/* Table of contents */}
            <div className="lg:sticky lg:top-24 self-start hidden lg:block">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-4">Contents</p>
              <nav className="space-y-1">
                {SECTIONS.map((s, i) => (
                  <a key={i} href={`#section-${i}`}
                    className="block text-xs text-white/40 hover:text-primary transition-colors py-1 leading-snug">
                    {s.title.split(". ")[1]}
                  </a>
                ))}
              </nav>
            </div>

            {/* Policy content */}
            <div className="space-y-10">
              {SECTIONS.map((s, i) => (
                <div key={i} id={`section-${i}`} className="scroll-mt-28">
                  <h2 className="text-lg font-bold text-white mb-4">{s.title}</h2>
                  <div className="space-y-3">
                    {s.content.split("\n\n").map((para, j) => {
                      if (para.startsWith("**") && para.includes(":**")) {
                        const [bold, rest] = para.split(/:\*\*\s*/);
                        const label = bold.replace("**", "");
                        return (
                          <div key={j}>
                            <span className="text-sm font-semibold text-white/80">{label}: </span>
                            <span className="text-sm text-white/50 leading-relaxed">{rest}</span>
                          </div>
                        );
                      }
                      if (para.startsWith("- ")) {
                        return (
                          <ul key={j} className="space-y-1.5 ml-3">
                            {para.split("\n").filter(l => l.startsWith("- ")).map((line, k) => (
                              <li key={k} className="flex items-start gap-2 text-sm text-white/50">
                                <span className="mt-1.5 h-1 w-1 rounded-full bg-primary/60 shrink-0" />
                                {line.replace("- ", "").replace(/\*\*(.*?)\*\*/g, "$1")}
                              </li>
                            ))}
                          </ul>
                        );
                      }
                      return (
                        <p key={j} className="text-sm text-white/50 leading-relaxed">
                          {para.replace(/\*\*(.*?)\*\*/g, "$1")}
                        </p>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Security highlight */}
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.05] p-6">
                <div className="flex items-start gap-3">
                  <Shield className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-primary mb-1">Our Security Commitment</p>
                    <p className="text-sm text-white/55 leading-relaxed">
                      Your API credentials are the keys to your trading account. We take this responsibility
                      extremely seriously. AES-256 encryption, server-side-only decryption, and regular
                      security audits are non-negotiable for us — not optional features.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Questions CTA */}
      <section className="py-16 border-t border-white/[0.05]">
        <div className="mx-auto max-w-xl px-6 text-center">
          <Mail className="mx-auto h-10 w-10 text-primary/60 mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Questions about your data?</h3>
          <p className="text-sm text-white/40 mb-6">
            We take privacy enquiries seriously. Email us at privacy@thiranalgo.com or use the contact form.
          </p>
          <Link href="/contact"
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white hover:shadow-lg hover:shadow-primary/20 hover:-translate-y-0.5 transition-all"
            style={{ background: "linear-gradient(135deg, hsl(160,84%,39%), hsl(160,84%,32%))" }}>
            Contact Us <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
