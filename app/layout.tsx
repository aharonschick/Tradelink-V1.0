import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import LayoutShell from "@/components/layoutshell";
import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "tradelink | Local Home Repair Marketplace",
  description:
    "Connect with verified local tradespeople, auto-match by experience or rate, or invite competitive bids.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.className}>
      <body className="min-h-screen flex flex-col bg-[#F3F2EE] text-[#0B1F44] antialiased">
        <LanguageProvider>
          <LayoutShell>{children}</LayoutShell>
        </LanguageProvider>
      </body>
    </html>
  );
}
