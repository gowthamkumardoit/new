import type { Metadata } from "next";
import { DM_Sans, IBM_Plex_Mono, Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { SubscriptionProvider } from "@/lib/subscription-context";
import { ThemeProvider } from "@/components/ThemeProvider";
import { MarketFeedProvider } from "@/lib/market-feed-context";

const dmSans = DM_Sans({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ThiranAlgo — Professional Algorithmic Options Trading Platform",
  description:
    "Deploy, automate, and scale options strategies across multiple accounts with real-time risk controls, backtesting, and institutional-grade analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider>
          <AuthProvider>
            <SubscriptionProvider>
              <MarketFeedProvider>{children}</MarketFeedProvider>
            </SubscriptionProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
