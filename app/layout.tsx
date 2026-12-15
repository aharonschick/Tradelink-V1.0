"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Plus_Jakarta_Sans } from "next/font/google";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  display: "swap",
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const extractName = (user: { email?: string; user_metadata?: { full_name?: string } } | null) => {
      if (!user) {
        setDisplayName(null);
        return;
      }
      const savedName = user.user_metadata?.full_name?.trim();
      if (savedName) {
        setDisplayName(savedName);
      } else if (user.email) {
        setDisplayName(user.email.split("@")[0]);
      } else {
        setDisplayName("Member");
      }
    };

    supabase.auth.getUser().then(({ data }) => extractName(data.user));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      extractName(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setDisplayName(null);
    setMobileMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  const navLinkClass = (path: string) =>
    `transition px-3.5 py-2 rounded-lg ${
      pathname === path
        ? "bg-blue-100/80 text-[#0B1F44] font-semibold"
        : "text-slate-700 hover:text-[#0B1F44] hover:bg-black/5"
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
      <body className="min-h-screen flex flex-col bg-[#F3F2EE] text-[#0B1F44] antialiased">
        <header className="bg-[#F3F2EE]/95 backdrop-blur border-b border-slate-300/80 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 h-24 flex items-center justify-between">
            <Link href="/" className="flex items-center focus:outline-none py-1">
              <img
                src="/logo.png"
                alt="tradelink"
                className="h-16 w-auto object-contain mix-blend-multiply"
              />
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-2 text-sm font-medium">
              <Link href="/jobs/new" className={navLinkClass("/jobs/new")}>
                Find Help
              </Link>
              <Link href="/dashboard" className={navLinkClass("/dashboard")}>
                Dashboard
              </Link>

              {displayName ? (
                <div className="ml-2 flex items-center gap-3">
                  <Link
                    href="/dashboard"
                    className="bg-blue-50 border border-blue-200 text-[#0B1F44] px-3.5 py-2 rounded-lg font-semibold hover:bg-blue-100 transition"
                  >
                    Hi, {displayName}
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="text-slate-600 hover:text-red-700 px-2.5 py-2 rounded-lg text-xs font-semibold transition"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  className="ml-2 bg-[#0B1F44] text-white px-5 py-2.5 rounded-lg hover:bg-blue-800 transition shadow-sm font-semibold"
                >
                  Create an Account
                </Link>
              )}
            </nav>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-[#0B1F44] hover:bg-black/5 border border-slate-300"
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
            <div className="md:hidden bg-[#F3F2EE] border-t border-slate-300 px-4 py-3 space-y-2 shadow-md">
              <Link
                href="/jobs/new"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-black/5 hover:text-[#0B1F44] font-medium"
              >
                Find Help
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-black/5 hover:text-[#0B1F44] font-medium"
              >
                Dashboard
              </Link>
              {displayName ? (
                <div className="pt-2 border-t border-slate-300 space-y-2">
                  <p className="px-3 text-sm font-bold text-[#0B1F44]">Signed in as {displayName}</p>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="block w-full text-center bg-white border border-slate-300 text-red-700 px-4 py-2 rounded-lg font-semibold"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center bg-[#0B1F44] text-white px-4 py-2.5 rounded-lg hover:bg-blue-800 font-semibold"
                >
                  Create an Account
                </Link>
              )}
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>

        <footer className="bg-[#ECEAE4] border-t border-slate-300 text-slate-600 text-sm">
          <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo.png"
                alt="tradelink"
                className="h-11 w-auto object-contain mix-blend-multiply"
              />
              <p className="text-xs text-slate-600">
                Verified local trades &bull; General service areas only for your privacy
              </p>
            </div>
            <div className="flex items-center gap-6 text-xs font-medium text-slate-700">
              <Link href="/jobs/new" className="hover:text-[#0B1F44] transition">
                Find Help
              </Link>
              <Link href="/dashboard" className="hover:text-[#0B1F44] transition">
                Dashboard
              </Link>
              {!displayName && (
                <Link href="/login" className="hover:text-[#0B1F44] transition">
                  Create an Account
                </Link>
              )}
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
