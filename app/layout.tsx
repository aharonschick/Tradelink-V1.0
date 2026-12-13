import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "TradeLink | Local Home Repair Marketplace",
  description: "Connect with verified local tradespeople, auto-match by experience or rate, or invite competitive bids.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col antialiased">
        <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link href="/" className="font-bold text-xl tracking-tight text-slate-900">
              Trade<span className="text-amber-600">Link</span>
            </Link>
            <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
              <Link href="/workers" className="hover:text-slate-900">
                Worker Directory
              </Link>
              <Link href="/jobs/new" className="hover:text-slate-900">
                Post a Job
              </Link>
              <Link href="/dashboard" className="hover:text-slate-900">
                Dashboard
              </Link>
              <Link
                href="/login"
                className="bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-slate-800 transition"
              >
                Sign In
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="bg-white border-t border-slate-200 py-8 text-center text-sm text-slate-500">
          TradeLink Marketplace &bull; General service areas only &bull; Verified local trades
        </footer>
      </body>
    </html>
  );
}
