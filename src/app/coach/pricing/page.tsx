"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Crown, CheckCircle2, AlertCircle, Receipt } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { PricingCards } from "@/components/PricingModal";
import { useCoachStore } from "@/context/CoachStore";

function CoachPricingInner() {
  const searchParams = useSearchParams();
  const reason = searchParams.get("reason");
  const { billing, refreshBilling } = useCoachStore();
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    refreshBilling();
  }, [refreshBilling]);

  const used = billing?.activeClientCount ?? 0;
  const max = billing?.maxClients ?? 2;
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const payments = billing?.payments ?? [];

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <Crown className="h-3.5 w-3.5" />
          Coach Subscription &amp; Pricing
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Simple Plans as You Grow
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Start free with up to 2 clients, then pay via Razorpay for Pro (₹250/month · 20 clients + all Premium features) or Scale (₹500/month · up to 100 clients).
        </p>
      </div>

      {/* Redirect alert when coach tried to add clients past their tier limit */}
      {reason === "client_limit" && used >= max && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 space-y-1">
            <p className="font-bold text-sm">
              Client Limit Reached ({used} / {max} clients on{" "}
              {billing?.planInfo.name ?? "Freemium"})
            </p>
            <p>
              Select <strong>Pro (₹250/mo for up to 20 clients)</strong> or{" "}
              <strong>Scale (₹500/mo for 21–100 clients)</strong> below to
              proceed to Razorpay payment and unlock more client slots.
            </p>
          </div>
        </div>
      )}

      {/* Live Usage Banner */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Current Active Plan
            </p>
            <p className="text-lg font-bold text-slate-900">
              {billing?.planInfo.name ?? "Freemium"}{" "}
              <span className="text-sm font-normal text-slate-500">
                ({billing?.planInfo.billingLabel ?? "₹0 / month"})
              </span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Onboarded Clients Used</p>
            <p className="text-base font-bold text-slate-900">
              {used} / {max} clients
            </p>
          </div>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${
              used >= max ? "bg-rose-500" : "bg-indigo-600"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-slate-500">
          Premium Features (Daily Food &amp; Calories alterations, Custom
          per-client plans, Media attachments, Voice replies):{" "}
          <strong
            className={
              billing?.premiumUnlocked ? "text-emerald-600" : "text-amber-600"
            }
          >
            {billing?.premiumUnlocked ? "Unlocked" : "Locked on Freemium"}
          </strong>
        </p>
      </div>

      {noticeMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          {noticeMsg}
        </div>
      )}

      <PricingCards
        onDowngraded={() => {
          setNoticeMsg("Switched back to Freemium (up to 2 clients).");
        }}
      />

      {/* Razorpay Payment History */}
      <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-bold text-slate-900">
              Razorpay Payment History
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">
            {payments.length} transaction{payments.length === 1 ? "" : "s"}
          </span>
        </div>

        {payments.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-slate-400">
            No Razorpay payments yet. Verified subscription payments and receipts appear here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {payments.map((p) => (
              <div
                key={p.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-slate-900 capitalize">
                    CoachOS {p.plan} Plan · ₹{p.amountInr}
                  </p>
                  <p className="font-mono text-[11px] text-slate-500">
                    Order: {p.razorpayOrderId}
                    {p.razorpayPaymentId ? ` · Payment: ${p.razorpayPaymentId}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-slate-400">
                    {p.paidAt ?? p.createdAt}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      p.status === "paid"
                        ? "bg-emerald-50 text-emerald-700"
                        : p.status === "created"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CoachPricingPage() {
  return (
    <RoleGuard allow="coach">
      <Suspense
        fallback={
          <div className="py-20 text-center text-sm text-slate-500">
            Loading pricing...
          </div>
        }
      >
        <CoachPricingInner />
      </Suspense>
    </RoleGuard>
  );
}
