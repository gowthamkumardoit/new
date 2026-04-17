import { MarketingNavbar } from "@/components/marketing/Navbar";
import { MarketingFooter } from "@/components/marketing/Footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen text-white" style={{ background: "#070c18" }}>
      <MarketingNavbar />
      <main className="pt-20">{children}</main>
      <MarketingFooter />
    </div>
  );
}
