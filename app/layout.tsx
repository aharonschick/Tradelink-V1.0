"use client";

import { useEffect, useRef, useState } from "react";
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
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const client = supabase;

    async function syncUserAndRole(user?: { id: string; user_metadata?: Record<string, unknown> } | null) {
      if (!user?.id) {
        setIsLoggedIn(false);
        setIsPro(false);
        setIsAdmin(false);
        return;
      }

      setIsLoggedIn(true);

      const [adminRes, workerRes] = await Promise.all([
        client
          .from("admin_users")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle(),
        client
          .from("worker_profiles")
          .select("id")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      setIsAdmin(!!adminRes.data);
      setIsPro(!!workerRes.data || user.user_metadata?.role === "worker");
    }

    client.auth.getUser().then(({ data }) => {
      syncUserAndRole(data.user);
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      syncUserAndRole(session?.user);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setIsLoggedIn(false);
    setIsPro(false);
    setIsAdmin(false);
    setAccountMenuOpen(false);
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
              {isPro ? (
                <>
                  <Link href="/" className={navLinkClass("/")}>
                    Job Board
                  </Link>
                  <Link href="/workers" className={navLinkClass("/workers")}>
                    My Pro Portal
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/jobs/new" className={navLinkClass("/jobs/new")}>
                    Find Help
                  </Link>
                  <Link href="/dashboard" className={navLinkClass("/dashboard")}>
                    Dashboard
                  </Link>
                  <Link href="/workers" className={navLinkClass("/workers")}>
                    Pro Portal
                  </Link>
                </>
              )}

              {isLoggedIn ? (
                <div className="relative ml-2" ref={dropdownRef}>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                    className="bg-[#0B1F44] text-white px-5 py-2.5 rounded-lg hover:bg-blue-800 transition shadow-sm font-semibold inline-flex items-center gap-2"
                  >
                    <span>My Account</span>
                    <svg
                      className={`w-4 h-4 transition-transform ${accountMenuOpen ? "rotate-180" : ""}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {accountMenuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-300 rounded-2xl shadow-lg py-1.5 z-30 text-sm">
                      {isAdmin && (
                        <>
                          <Link
                            href="/admin"
                            onClick={() => setAccountMenuOpen(false)}
                            className="block px-4 py-2.5 text-blue-700 hover:bg-blue-50 font-bold transition"
                          >
                            Admin Console
                          </Link>
                          <div className="my-1 border-t border-slate-200" />
                        </>
                      )}
                      <Link
                        href="/profile"
                        onClick={() => setAccountMenuOpen(false)}
                        className="block px-4 py-2.5 text-[#0B1F44] hover:bg-blue-50 font-medium transition"
                      >
                        Profile
                      </Link>
                      <Link
                        href="/settings"
                        onClick={() => setAccountMenuOpen(false)}
                        className="block px-4 py-2.5 text-[#0B1F44] hover:bg-blue-50 font-medium transition"
                      >
                        Settings
                      </Link>
                      <Link
                        href="/contact"
                        onClick={() => setAccountMenuOpen(false)}
                        className="block px-4 py-2.5 text-[#0B1F44] hover:bg-blue-50 font-medium transition"
                      >
                        Contact Us
                      </Link>
                      <div className="my-1 border-t border-slate-200" />
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full text-left px-4 py-2.5 text-red-700 hover:bg-red-50 font-semibold transition"
                      >
                        Sign Out
                      </button>
                    </div>
                  )}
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
            <div className="md:hidden bg-[#F3F2EE] border-t border-slate-300 px-4 py-3 space-y-1.5 shadow-md">
              {isPro ? (
                <>
                  <Link
                    href="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-black/5 hover:text-[#0B1F44] font-medium"
                  >
                    Job Board
                  </Link>
                  <Link
                    href="/workers"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-black/5 hover:text-[#0B1F44] font-medium"
                  >
                    My Pro Portal
                  </Link>
                </>
              ) : (
                <>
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
                  <Link
                    href="/workers"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-slate-700 hover:bg-black/5 hover:text-[#0B1F44] font-medium"
                  >
                    Pro Portal
                  </Link>
                </>
              )}

              {isLoggedIn ? (
                <div className="pt-2 mt-2 border-t border-slate-300 space-y-1">
                  <p className="px-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                    My Account
                  </p>
                  {isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="block px-3 py-2 rounded-lg text-blue-700 hover:bg-blue-50 font-bold"
                    >
                      Admin Console
                    </Link>
                  )}
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-[#0B1F44] hover:bg-black/5 font-medium"
                  >
                    Profile
                  </Link>
                  <Link
                    href="/settings"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-[#0B1F44] hover:bg-black/5 font-medium"
                  >
                    Settings
                  </Link>
                  <Link
                    href="/contact"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-3 py-2 rounded-lg text-[#0B1F44] hover:bg-black/5 font-medium"
                  >
                    Contact Us
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="block w-full text-left px-3 py-2 rounded-lg text-red-700 hover:bg-red-50 font-semibold"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center bg-[#0B1F44] text-white px-4 py-2.5 rounded-lg hover:bg-blue-800 font-semibold mt-2"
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
              {isPro ? (
                <>
                  <Link href="/" className="hover:text-[#0B1F44] transition">
                    Job Board
                  </Link>
                  <Link href="/workers" className="hover:text-[#0B1F44] transition">
                    My Pro Portal
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/jobs/new" className="hover:text-[#0B1F44] transition">
                    Find Help
                  </Link>
                  <Link href="/dashboard" className="hover:text-[#0B1F44] transition">
                    Dashboard
                  </Link>
                  <Link href="/workers" className="hover:text-[#0B1F44] transition">
                    Pro Portal
                  </Link>
                </>
              )}
              <Link href="/contact" className="hover:text-[#0B1F44] transition">
                Contact Us
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
