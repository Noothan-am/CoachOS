"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Sparkles,
  Users,
  ClipboardList,
  LogOut,
  Copy,
  Check,
} from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";

const COACH_PATHS = ["/coach", "/programs", "/chat", "/check-ins"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { sessionRole, authUser, logout, checkIns, clients } =
    useCoachStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isCoachRoute =
    COACH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`)) &&
    pathname !== "/coach/login";

  // Never show Coach navigation on landing (/), login pages, Client pages, Storefront, or when not logged in as Coach
  if (!isCoachRoute || sessionRole !== "coach") {
    return <>{children}</>;
  }

  const pendingCheckIns = checkIns.filter((c) => c.status === "pending").length;
  const pendingOnboards = clients.filter((c) => c.onboarded === false).length;
  const displayName = authUser?.name ?? "Coach";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const coachTabs = [
    {
      href: "/coach",
      label: "Clients",
      icon: Users,
      badge: pendingCheckIns + pendingOnboards || undefined,
    },
    {
      href: "/coach/plans",
      label: "Plans",
      icon: ClipboardList,
    },
  ];

  const handleCopyInviteLink = () => {
    const url = `${window.location.origin}/storefront`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSignOut = () => {
    setMenuOpen(false);
    logout();
    router.push("/coach/login");
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-slate-900 flex flex-col">
      {/* Coach-Only Top Navigation Bar (Zero Client Portal links!) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/coach" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                CoachOS
              </span>
              <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                Coach
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1 rounded-xl bg-slate-100/90 p-1">
            {coachTabs.map((tab) => {
              const active =
                pathname === tab.href ||
                (tab.href === "/coach/plans" && pathname === "/programs");
              const Icon = tab.icon;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
                    active
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span className="ml-0.5 rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white leading-none">
                      {tab.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied Sign-Up Link
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                  Copy Sign-Up Link
                </>
              )}
            </button>

            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white hover:opacity-90 transition"
              title="Coach Account"
            >
              {initials}
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-11 z-20 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg space-y-1">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <p className="text-xs font-semibold text-slate-900">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {authUser?.email ?? "Coach Account"}
                    </p>
                  </div>
                  <button
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
