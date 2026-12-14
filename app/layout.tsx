"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

function TradeLinkLogo({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://w3.org"
      className={className}
      aria-hidden="true"
    >
      {/* Outer circle */}
      <circle cx="50" cy="50" r="44" stroke="#0B1F44" strokeWidth="4.5" />
      {/* Interlocking geometric TL monogram */}
      <path
        d="M23 32H69V40H51V92M43 92V40H23V32Z"
        stroke="#0B1F44"
        strokeWidth="4.2"
        strokeLinejoin="miter"
      />
      <path
        d="M51 40H69V48H59V74H87M51 40V82H83"
        stroke="#0B1F44"
        strokeWidth="4.2"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const navLinkClass = (path: string) =>
    `transition px-3.5 py-2 rounded-lg ${
      pathname === path
        ? "bg-blue-50 text-[#0B1F44] font-semibold"
        : "text-slate-600 hover:text-[#0B1F44] hover:bg-slate-100"
    }`;

  return (
    <html lang="en" className={plusJakarta.className}>
      <head>
        <title>tradelink | Local Home Repair Marketplace</title>
        <meta
          name="description"
          content="Connect with verified local tradespeople, auto-match by experience or rate, or invite competitive bids."
        />
      </head>
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-900 antialiased">
        <header className="bg-white/95 backdrop-blur border-b border-slate-300 sticky top-0 z-20 shadow-sm">
          <div className="max-w-6xl mx-auto px-4 h-18 py-3 flex items-center justify-between">
            <Link
              href="/"
              className="flex items-center gap-2.5 group focus:outline-none"
            >
              <TradeLinkLogo className="w-9 h-9 transition-transform group-hover:scale-105" />
              <span className="text-2xl tracking-tight text-[#0B1F44] lowercase leading-none">
                <span className="font-extrabold">trade</span>
                <span className="font-light text-blue-700">link</span>
              </span>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-2 text-sm font-medium">
              <Link href="/jobs/new" className={navLinkClass("/jobs/new")}>
                Find Help
              </Link>
              <Link href="/dashboard" className={navLinkClass("/dashboard")}>
                Dashboard
              </Link>
              <Link
                href="/login"
                className="ml-2 bg-[#0B1F44] text-white px-4 py-2.5 rounded-lg hover:bg-blue-800 transition shadow-sm font-semibold"
              >
                Create an Account
              </Link>
            </nav>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-[#0B1F44] hover:bg-slate-100 border border-slate-300"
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
                className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-[#0B1F44] font-medium"
              >
                Find Help
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-blue-50 hover:text-[#0B1F44] font-medium"
              >
                Dashboard
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center bg-[#0B1F44] text-white px-4 py-2.5 rounded-lg hover:bg-blue-800 font-semibold"
              >
                Create an Account
              </Link>
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <footer className="bg-slate-100 border-t border-slate-300 text-slate-600 text-sm">
          <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <TradeLinkLogo className="w-6 h-6" />
              <div>
                <p className="text-base tracking-tight text-[#0B1F44] lowercase leading-none">
                  <span className="font-extrabold">trade</span>
                  <span className="font-light text-blue-700">link</span>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Verified local trades &bull; General service areas only for your privacy
                </p>
              </div>
            </div>
            <div className="flex items-center gap-6 text-xs font-medium text-slate-600">
              <Link href="/jobs/new" className="hover:text-[#0B1F44] transition">
                Find Help
              </Link>
              <Link href="/dashboard" className="hover:text-[#0B1F44] transition">
                Dashboard
              </Link>
              <Link href="/login" className="hover:text-[#0B1F44] transition">
                Create an Account
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
