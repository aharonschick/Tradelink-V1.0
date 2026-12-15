"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [isSignUp, setIsSignUp] = useState(true);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    if (!isSupabaseConfigured || !supabase) {
      setMessage({
        type: "error",
        text: "Supabase is not connected yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel.",
      });
      return;
    }

    setLoading(true);

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      setLoading(false);

      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }

      // If email confirmation is turned OFF in Supabase, session starts immediately
      if (data.session) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setMessage({
          type: "success",
          text: "Account created! Check your email to confirm your address, then sign in.",
        });
        setIsSignUp(false);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      setLoading(false);

      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }

      router.push("/dashboard");
      router.refresh();
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-slate-300 rounded-3xl p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-extrabold text-[#0B1F44]">
            {isSignUp ? "Create an Account" : "Welcome Back"}
          </h1>
          <p className="text-sm text-slate-600">
            {isSignUp
              ? "Join TradeLink to find help, message pros, and track jobs."
              : "Sign in to access your TradeLink dashboard."}
          </p>
        </div>

        {message && (
          <div
            className={`px-4 py-3 rounded-xl text-sm border ${
              message.type === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-blue-50 border-blue-200 text-[#0B1F44]"
            }`}
          >
            {message.text}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0B1F44] text-white font-semibold py-3 rounded-xl hover:bg-blue-800 transition shadow-sm disabled:opacity-60"
          >
            {loading
              ? "Please wait..."
              : isSignUp
              ? "Create an Account"
              : "Sign In"}
          </button>
        </form>

        <div className="text-center pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp);
              setMessage(null);
            }}
            className="text-sm font-semibold text-blue-700 hover:text-[#0B1F44] transition"
          >
            {isSignUp
              ? "Already have an account? Sign In"
              : "Need an account? Create an Account"}
          </button>
        </div>
      </div>
    </div>
  );
}
