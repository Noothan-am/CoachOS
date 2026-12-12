"use client";

import React from "react";
import Link from "next/link";
import {
  Sparkles,
  Users,
  UserCheck,
  ArrowRight,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";

export default function LandingPage() {
  const { authReady, sessionRole, logout } = useCoachStore();

  return (
    <div className="min-h-screen bg-[#FAFAFB] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl space-y-8">
        {/* Brand Hero */}
        <div className="text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            CoachOS
          </h1>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Separate, authenticated workspaces for Coaches and Clients. Sign in to
            your portal below.
          </p>
        </div>

        {/* Active Session Notice if already signed in */}
        {authReady && sessionRole && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-emerald-900">
              <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>
                Signed in as{" "}
                <strong className="capitalize">{sessionRole}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={sessionRole === "coach" ? "/coach" : "/client"}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Open {sessionRole === "coach" ? "Coach Dashboard" : "Client Portal"}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Two Completely Separate Doors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Coach Door */}
          <Link
            href={sessionRole === "coach" ? "/coach" : "/coach/login"}
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs hover:border-slate-900 hover:shadow-md transition flex flex-col justify-between gap-6"
          >
            <div className="space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Coach Portal
                </h2>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Onboard clients, build coaching plans, and manage messaging.{" "}
                  <strong className="text-slate-700">
                    Open instant signup with email — no approval needed.
                  </strong>{" "}
                  Free up to 2 clients; Pro ₹250/mo (20) &amp; Scale ₹500/mo (100).
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-[11px] font-medium text-slate-400">
                /coach/login
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 group-hover:translate-x-0.5 transition">
                Sign In / Free Sign Up
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>

          {/* Client Door */}
          <Link
            href={sessionRole === "client" ? "/client" : "/client/login"}
            className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs hover:border-slate-900 hover:shadow-md transition flex flex-col justify-between gap-6"
          >
            <div className="space-y-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Client Portal
                </h2>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  View your personal plan, log daily food & calories, track progress,
                  and message your coach.{" "}
                  <strong className="text-slate-700">
                    Requires coach onboarding.
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-[11px] font-medium text-slate-400">
                /client/login
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition">
                Client Sign In
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </Link>
        </div>

        <p className="text-center text-xs text-slate-400">
          Interested in applying for coaching?{" "}
          <Link
            href="/storefront"
            className="font-medium text-slate-600 hover:text-slate-900 underline"
          >
            Apply on the Sign-Up Page
          </Link>
        </p>
      </div>
    </div>
  );
}
