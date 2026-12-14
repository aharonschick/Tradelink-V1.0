"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "./globals.css";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const navLinkClass = (path: string) =>
    `transition px-3 py-1.5 rounded-lg ${
      pathname === path
        ? "bg-blue-50 text-blue-700 font-semibold"
        : "text-slate-600 hover:text-blue-700 hover:bg-slate-100"
    }`;

  return (
    <html lang="en">
      <head>
        <title>TradeLink | Local Home Repair Marketplace</title>
        <meta
          name="description"
          content="Connect with verified local tradespeople, auto-match by experience or rate, or invite competitive bids."
        />
      </head>
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        <header className="bg-white/95 backdrop-blur border-b border-slate-300 sticky top-0 z-20 shadow-sm">
          <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link
              href="/"
              className="font-bold text-xl tracking-tight text-slate-900 flex items-center gap-2"
            >
              <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-blue-800 text-white flex items-center justify-center text-sm font-extrabold shadow-sm">
                TL
              </span>
              <span>
                Trade<span className="text-blue-600">Link</span>
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-3 text-sm font-medium">
              <Link href="/jobs/new" className={navLinkClass("/jobs/new")}>
                Post a Job
              </Link>
              <Link href="/dashboard" className={navLinkClass("/dashboard")}>
                Dashboard
              </Link>
              <Link
                href="/login"
                className="ml-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition shadow-sm font-semibold"
              >
                Make an Account
              </Link>
            </nav>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 border border-slate-300"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>

          {/* Mobile Dropdown Navigation */}
          {mobileMenuOpen && (
            <div className="md:hidden bg-white border-t border-slate-200 px-4 py-3 space-y-2 shadow-md">
              <Link
                href="/jobs/new"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700 font-medium"
              >
                Post a Job
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-blue-700 font-medium"
              >
                Dashboard
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center bg-blue-600 text-white px-4 py-2.5 rounded-lg hover:bg-blue-700 font-semibold"
              >
                Make an Account
              </Link>
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <footer className="bg-slate-100 border-t border-slate-300 text-slate-600 text-sm">
          <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-slate-800">
                Trade<span className="text-blue-600">Link</span> Marketplace
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Verified local trades &bull; General service areas only for your privacy
              </p>
            </div>
            <div className="flex items-center gap-6 text-xs font-medium text-slate-600">
              <Link href="/jobs/new" className="hover:text-blue-600 transition">
                Post a Repair
              </Link>
              <Link href="/dashboard" className="hover:text-blue-600 transition">
                My Dashboard
              </Link>
              <Link href="/login" className="hover:text-blue-600 transition">
                Make an Account
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
