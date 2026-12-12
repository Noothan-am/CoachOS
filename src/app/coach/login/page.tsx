"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, ShieldAlert, LogOut, ArrowRight, Check, Crown, Lock } from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";
import { api } from "@/lib/api";
import { NicheId } from "@/types/coach";

export default function CoachLoginPage() {
  const router = useRouter();
  const { authReady, sessionRole, login, register, logout } = useCoachStore();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [hasCoach, setHasCoach] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [niche, setNiche] = useState<NicheId>("fitness");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .authStatus()
      .then((res) => {
        setHasCoach(res.hasCoach);
        if (!res.hasCoach) {
          setMode("register");
        }
      })
      .catch(() => setHasCoach(true));
  }, []);

  useEffect(() => {
    if (authReady && sessionRole === "coach") {
      router.replace("/coach");
    }
  }, [authReady, sessionRole, router]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center text-sm text-slate-500">
        Loading...
      </div>
    );
  }

  // Strictly block logged-in Clients from entering Coach Login
  if (sessionRole === "client") {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 shadow-sm text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Access Blocked</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              You are currently signed in as a Client. Clients cannot access the
              Coach Portal.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <Link
              href="/client"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
            >
              Return to Client Portal
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({
          name,
          email,
          password,
          niche,
          handle: handle.trim() || undefined,
          bio: bio.trim() || undefined,
        });
      }
      router.push("/coach");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl space-y-6">
        <div className="text-center space-y-2 max-w-md mx-auto">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {mode === "register" ? "Create Free Coach Account" : "Coach Login"}
          </h1>
          <p className="text-sm text-slate-500">
            {mode === "register" || hasCoach === false
              ? "Anyone with an email can sign up instantly — no approval required."
              : "Sign in or register free with your email — instant access, no approval needed."}
          </p>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-semibold text-emerald-700">
            <Check className="h-3 w-3" />
            Open Instant Registration · Starts on Freemium (₹0/mo)
          </div>
        </div>

        <div className="max-w-md mx-auto rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5">
          <div className="flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              Coach Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              Create Coach Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "register" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Your Name *
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Handle (Optional)
                    </label>
                    <input
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      placeholder="@yourhandle"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Primary Coaching Category
                  </label>
                  <select
                    value={niche}
                    onChange={(e) => setNiche(e.target.value as NicheId)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="fitness">Fitness</option>
                    <option value="career">Career / Tech</option>
                    <option value="tutor">Study / Exam</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Short Bio (Optional)
                  </label>
                  <input
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="What you help clients achieve"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Email Address *
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Password *
              </label>
              <input
                required
                type="password"
                minLength={mode === "register" ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "register" ? "Minimum 6 characters" : "Enter your password"
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition"
            >
              {submitting
                ? "Please wait..."
                : mode === "login"
                  ? "Sign In to Coach Dashboard"
                  : "Register Free & Open Dashboard"}
            </button>
          </form>
        </div>

        {/* Upfront Freemium & Paid Pricing Summary */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Crown className="h-4 w-4 text-indigo-600" />
              Freemium &amp; Coach Plans
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Upgrade anytime
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
              <p className="font-bold text-slate-900">Freemium · ₹0/mo</p>
              <p className="font-semibold text-slate-700">Max 2 clients</p>
              <p className="text-[11px] text-slate-500 leading-snug">
                1 basic plan, weekly tracking &amp; text chat.{" "}
                <span className="inline-flex items-center gap-0.5 text-amber-700 font-medium">
                  <Lock className="h-2.5 w-2.5" /> Premium locked
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-1">
              <p className="font-bold text-indigo-950">Pro · ₹250/mo</p>
              <p className="font-semibold text-indigo-700">Up to 20 clients</p>
              <p className="text-[11px] text-slate-600 leading-snug">
                All Premium features: Daily Food &amp; Calories, custom per-client plans, media &amp; voice notes.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1">
              <p className="font-bold text-slate-900">Scale · ₹500/mo</p>
              <p className="font-semibold text-slate-700">21 to 100 clients</p>
              <p className="text-[11px] text-slate-500 leading-snug">
                All Premium features included for growing coaching businesses.
              </p>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          <Link href="/" className="hover:text-slate-700">
            ← Back to Home
          </Link>
        </p>
      </div>
    </div>
  );
}
