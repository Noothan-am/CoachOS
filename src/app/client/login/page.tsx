"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  UserCheck,
  ShieldAlert,
  LogOut,
  ArrowRight,
  Lock,
  CheckCircle2,
} from "lucide-react";
import { api } from "@/lib/api";
import { setStoredSession } from "@/lib/session";
import { useCoachStore } from "@/context/CoachStore";
import { NicheId } from "@/types/coach";

function ClientLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") ?? "";

  const { authReady, sessionRole, logout } = useCoachStore();

  const [mode, setMode] = useState<"login" | "request">("login");
  const [email, setEmail] = useState(emailParam);
  const [password, setPassword] = useState("");
  const [reqName, setReqName] = useState("");
  const [reqNiche, setReqNiche] = useState<NicheId>("fitness");
  const [reqGoal, setReqGoal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingNotice, setPendingNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authReady && sessionRole === "client") {
      router.replace("/client");
    }
  }, [authReady, sessionRole, router]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center text-sm text-slate-500">
        Loading...
      </div>
    );
  }

  // Strictly block logged-in Coaches from accessing Client Login / Client Portal
  if (sessionRole === "coach") {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 shadow-sm text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Access Blocked</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              You are signed in as a Coach. Coaches cannot access the Client Portal.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <Link
              href="/coach"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
            >
              Return to Coach Dashboard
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
    setPendingNotice(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await api.clientLogin(email, password);
        setStoredSession({ role: "client", token: res.token });
        router.push("/client");
      } else {
        const res = await api.clientRequestAccess({
          name: reqName,
          email,
          password,
          niche: reqNiche,
          goal: reqGoal,
        });
        setPendingNotice(res.message);
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <UserCheck className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Client Portal Login
          </h1>
          <p className="text-sm text-slate-500">
            Only clients onboarded by their coach can sign in and view their portal.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-5">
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
              Client Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("request");
                setError(null);
                setPendingNotice(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === "request"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500"
              }`}
            >
              Request Onboarding
            </button>
          </div>

          {pendingNotice && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{pendingNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "request" && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="e.g. Riya Sharma"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Coaching Type
                    </label>
                    <select
                      value={reqNiche}
                      onChange={(e) => setReqNiche(e.target.value as NicheId)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="fitness">Fitness</option>
                      <option value="career">Career / Tech</option>
                      <option value="tutor">Study / Exam</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Main Goal
                    </label>
                    <input
                      value={reqGoal}
                      onChange={(e) => setReqGoal(e.target.value)}
                      placeholder="e.g. Drop 6 kg"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your portal password"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800 flex items-start gap-2">
                <Lock className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition"
            >
              {submitting
                ? "Checking access..."
                : mode === "login"
                  ? "Sign In to Client Portal"
                  : "Request Coach Onboarding"}
            </button>
          </form>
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

export default function ClientLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center text-sm text-slate-500">
          Loading...
        </div>
      }
    >
      <ClientLoginInner />
    </Suspense>
  );
}
