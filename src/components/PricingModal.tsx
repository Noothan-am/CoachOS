"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Check,
  Crown,
  Sparkles,
  Lock,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";
import { CoachPlanId } from "@/lib/api";

const PLANS_UI: {
  id: CoachPlanId;
  name: string;
  price: string;
  clientsLabel: string;
  badge?: string;
  highlight?: boolean;
  features: string[];
}[] = [
  {
    id: "free",
    name: "Freemium",
    price: "₹0",
    clientsLabel: "Up to 2 clients",
    features: [
      "Max 2 onboarded clients",
      "1 basic coaching plan",
      "Weekly progress tracking",
      "Direct text messaging",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "₹250",
    clientsLabel: "Up to 20 clients",
    badge: "Most Popular",
    highlight: true,
    features: [
      "Up to 20 onboarded clients",
      "Daily Food & Calories alterations",
      "Custom per-client personal plans",
      "Photo, video & PDF chat attachments",
      "Voice note check-in replies",
    ],
  },
  {
    id: "scale",
    name: "Scale",
    price: "₹500",
    clientsLabel: "21 to 100 clients",
    badge: "Creators & Teams",
    features: [
      "Above 20 up to 100 clients",
      "All Pro Premium features included",
      "Daily Food & Calories coaching for all",
      "Unlimited custom client plans",
      "High-volume client management",
    ],
  },
];

export function PricingCards({
  onDowngraded,
}: {
  onDowngraded?: () => void;
}) {
  const router = useRouter();
  const { billing, downgradeToFree, closePricingModal } = useCoachStore();
  const [downgrading, setDowngrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentPlan = billing?.plan ?? "free";

  const handleSelect = async (planId: CoachPlanId) => {
    if (planId === currentPlan) return;
    setError(null);

    if (planId === "free") {
      setDowngrading(true);
      try {
        await downgradeToFree();
        onDowngraded?.();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not switch to Freemium."
        );
      } finally {
        setDowngrading(false);
      }
      return;
    }

    // Paid plans ALWAYS go to the dedicated Razorpay Payment Page — never unlock without payment!
    closePricingModal();
    router.push(`/coach/checkout?plan=${planId}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
          <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0" />
          Secured by Razorpay · UPI, GPay, PhonePe, Cards &amp; Netbanking
        </span>
        <span className="text-[11px] font-medium text-slate-500">
          0% cut on your client payments
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* 3 Pricing Tier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PLANS_UI.map((plan) => {
          const isCurrent = plan.id === currentPlan;
          return (
            <div
              key={plan.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between transition ${
                plan.highlight
                  ? "border-indigo-600 bg-indigo-50/25 ring-2 ring-indigo-600/15"
                  : "border-slate-200 bg-white"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {plan.name}
                  </span>
                  {plan.badge && (
                    <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {plan.badge}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                    {plan.price}
                  </span>
                  <span className="text-xs text-slate-500">/ month</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-indigo-600">
                  {plan.clientsLabel}
                </p>

                <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                  {plan.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2 text-xs text-slate-700"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent || downgrading}
                onClick={() => handleSelect(plan.id)}
                className={`mt-5 w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-semibold transition ${
                  isCurrent
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                    : plan.highlight
                      ? "bg-indigo-600 text-white hover:bg-indigo-700"
                      : "bg-slate-900 text-white hover:bg-slate-800"
                } disabled:opacity-70`}
              >
                {isCurrent ? (
                  "Current Active Plan"
                ) : plan.id === "free" ? (
                  downgrading ? (
                    "Switching..."
                  ) : (
                    "Switch to Freemium"
                  )
                ) : (
                  <>
                    Pay {plan.price}/mo with Razorpay
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PricingModal() {
  const { pricingPrompt, closePricingModal, billing } = useCoachStore();

  if (!pricingPrompt.open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={closePricingModal}
      />
      <div className="relative z-10 w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              {pricingPrompt.feature ? (
                <Lock className="h-5 w-5" />
              ) : (
                <Crown className="h-5 w-5" />
              )}
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                <Sparkles className="h-3 w-3" />
                Upgrade CoachOS Plan
              </span>
              <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                {pricingPrompt.title ||
                  "Upgrade to Unlock More Clients & Premium Features"}
              </h2>
              {pricingPrompt.reason && (
                <p className="mt-1 text-sm text-slate-600">
                  {pricingPrompt.reason}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={closePricingModal}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close pricing"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {billing && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900">
            Current usage:{" "}
            <strong>
              {billing.activeClientCount} / {billing.maxClients} clients
            </strong>{" "}
            on <strong>{billing.planInfo.name}</strong> (
            {billing.planInfo.billingLabel}). Select a plan below to proceed to
            secure Razorpay payment.
          </div>
        )}

        <PricingCards />
      </div>
    </div>
  );
}
