"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert, Lock, LogOut, ArrowRight } from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";
import { SessionRole } from "@/lib/session";

export function RoleGuard({
  allow,
  children,
}: {
  allow: SessionRole;
  children: React.ReactNode;
}) {
  const { authReady, sessionRole, logout } = useCoachStore();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }

  // Case 1: Logged in with the WRONG role -> STRICTLY BLOCKED!
  if (sessionRole && sessionRole !== allow) {
    const isCoachTryingClient = sessionRole === "coach" && allow === "client";
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 shadow-sm text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Access Blocked</h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              {isCoachTryingClient
                ? "You are signed in as a Coach. Coaches cannot view or access Client Portal pages."
                : "You are signed in as a Client. Clients cannot view or access Coach Dashboard pages."}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-center">
            <Link
              href={sessionRole === "coach" ? "/coach" : "/client"}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
            >
              Go to {sessionRole === "coach" ? "Coach Dashboard" : "Client Portal"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Not logged in -> STRICTLY BLOCKED!
  if (!sessionRole) {
    const loginHref = allow === "coach" ? "/coach/login" : "/client/login";
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {allow === "coach" ? "Coach Login Required" : "Client Login Required"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
              {allow === "coach"
                ? "This page is locked. Sign in with your Coach account to manage clients and plans."
                : "This page is locked. Only clients onboarded by their coach can sign in and access their portal."}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2 justify-center">
            <Link
              href={loginHref}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
            >
              Sign In as {allow === "coach" ? "Coach" : "Client"}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
