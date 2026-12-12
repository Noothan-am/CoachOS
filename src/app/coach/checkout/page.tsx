"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Crown,
  ExternalLink,
  KeyRound,
  Lock,
  ShieldCheck,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { useCoachStore } from "@/context/CoachStore";
import { api } from "@/lib/api";

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckoutInstance;
  }
}

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    code?: string;
    description?: string;
    reason?: string;
  };
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    cb: (response: RazorpayFailureResponse) => void
  ) => void;
}

type PaidPlanId = "pro" | "scale";

const PAID_PLAN_DETAILS: Record<
  PaidPlanId,
  {
    id: PaidPlanId;
    name: string;
    priceInr: number;
    clientsLabel: string;
    tagline: string;
    features: string[];
  }
> = {
  pro: {
    id: "pro",
    name: "Pro",
    priceInr: 250,
    clientsLabel: "Up to 20 onboarded clients",
    tagline: "Best for solo fitness, career & study coaches growing past 2 clients.",
    features: [
      "Up to 20 active onboarded clients",
      "Daily Food & Calories review & meal alterations",
      "Custom per-client personal plans & unlimited templates",
      "Photo, video & PDF chat attachments",
      "Voice note replies on weekly check-ins",
      "0% platform fee on what your clients pay you",
    ],
  },
  scale: {
    id: "scale",
    name: "Scale",
    priceInr: 500,
    clientsLabel: "21 to 100 onboarded clients",
    tagline: "Built for high-volume creators & coaching businesses scaling to 100 clients.",
    features: [
      "Up to 100 active onboarded clients",
      "Every Pro Premium feature included",
      "Daily Food & Calories coaching across your entire roster",
      "Unlimited custom plans & personal client copies",
      "Media attachments & voice note check-in replies",
      "0% platform fee on what your clients pay you",
    ],
  },
};

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function CoachCheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPlan = searchParams.get("plan");
  const initialPlan: PaidPlanId = requestedPlan === "scale" ? "scale" : "pro";

  const { authUser, billing, applyBillingStatus, refreshBilling } = useCoachStore();

  const [selectedPlan, setSelectedPlan] = useState<PaidPlanId>(initialPlan);
  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [verifiedReceipt, setVerifiedReceipt] = useState<{
    orderId: string;
    paymentId: string;
    planName: string;
    amountInr: number;
    maxClients: number;
  } | null>(null);

  useEffect(() => {
    if (requestedPlan === "pro" || requestedPlan === "scale") {
      setSelectedPlan(requestedPlan);
    }
  }, [requestedPlan]);

  useEffect(() => {
    refreshBilling();
  }, [refreshBilling]);

  const plan = PAID_PLAN_DETAILS[selectedPlan];
  const isAlreadyOnPlan = billing?.plan === selectedPlan;
  const razorpayConfigured = billing?.razorpayConfigured ?? false;
  const razorpayMode = billing?.razorpayMode ?? "unconfigured";

  const handleSelectPlanTab = (nextPlan: PaidPlanId) => {
    setSelectedPlan(nextPlan);
    setErrorMsg(null);
    setErrorCode(null);
    setStatusMessage(null);
    router.replace(`/coach/checkout?plan=${nextPlan}`);
  };

  const handlePayWithRazorpay = async () => {
    setErrorMsg(null);
    setErrorCode(null);
    setStatusMessage("Creating secure Razorpay order...");
    setProcessing(true);

    try {
      // 1. Create authoritative Razorpay Order on backend
      const order = await api.createRazorpayOrder(selectedPlan);

      // 2. Load official Razorpay Checkout script
      setStatusMessage("Opening Razorpay Checkout...");
      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded || !window.Razorpay) {
        await api.cancelRazorpayOrder(order.orderId, "Razorpay Checkout JS failed to load");
        setErrorMsg(
          "Could not load Razorpay Checkout (https://checkout.razorpay.com/v1/checkout.js). Check your internet connection and try again."
        );
        setStatusMessage(null);
        setProcessing(false);
        return;
      }

      // 3. Open official Razorpay Checkout payment sheet
      let handledFinalState = false;

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "CoachOS",
        description: `${order.planName} Plan — Up to ${order.maxClients} clients (₹${order.amountInr}/mo)`,
        order_id: order.orderId,
        prefill: {
          name: order.coach.name,
          email: order.coach.email,
        },
        notes: {
          plan: order.plan,
        },
        theme: {
          color: "#4f46e5",
        },
        handler: async (response) => {
          handledFinalState = true;
          setStatusMessage("Verifying payment signature with server...");
          try {
            const verified = await api.verifyRazorpayPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            applyBillingStatus(verified);
            setVerifiedReceipt({
              orderId: verified.orderId,
              paymentId: verified.paymentId,
              planName: verified.planInfo.name,
              amountInr: verified.planInfo.priceInr,
              maxClients: verified.maxClients,
            });
            setStatusMessage(null);
          } catch (verifyErr) {
            const e = verifyErr as Error & { code?: string };
            setErrorCode(e.code ?? null);
            setErrorMsg(
              e.message ||
                "Payment signature verification failed. Your plan has not been upgraded."
            );
            setStatusMessage(null);
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            if (handledFinalState) return;
            handledFinalState = true;
            try {
              const updated = await api.cancelRazorpayOrder(order.orderId);
              applyBillingStatus(updated);
            } catch {
              // ignore cancel log error
            }
            setStatusMessage(null);
            setErrorMsg(
              `Payment was cancelled before completion. Your account remains on ${billing?.planInfo.name ?? "Freemium"} (max ${billing?.maxClients ?? 2} clients).`
            );
            setProcessing(false);
          },
        },
      });

      rzp.on("payment.failed", async (failResp) => {
        if (handledFinalState) return;
        handledFinalState = true;
        const reason =
          failResp?.error?.description ||
          failResp?.error?.reason ||
          "Payment declined by Razorpay";
        try {
          const updated = await api.cancelRazorpayOrder(order.orderId, reason);
          applyBillingStatus(updated);
        } catch {
          // ignore
        }
        setStatusMessage(null);
        setErrorMsg(`Payment failed: ${reason}. Your plan was not upgraded.`);
        setProcessing(false);
      });

      rzp.open();
    } catch (err) {
      const e = err as Error & { code?: string };
      setErrorCode(e.code ?? null);
      setErrorMsg(e.message || "Could not start Razorpay checkout.");
      setStatusMessage(null);
      setProcessing(false);
    }
  };

  if (verifiedReceipt) {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <div className="rounded-3xl border border-emerald-200 bg-white p-8 shadow-sm text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              Razorpay Payment Verified
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Welcome to CoachOS {verifiedReceipt.planName}!
            </h1>
            <p className="text-sm text-slate-600">
              Your subscription is active. You can now onboard up to{" "}
              <strong>{verifiedReceipt.maxClients} clients</strong> and use all Premium features.
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Plan Activated</span>
              <span className="font-semibold text-slate-900">
                {verifiedReceipt.planName} (₹{verifiedReceipt.amountInr}/month)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Razorpay Payment ID</span>
              <span className="font-mono font-medium text-slate-800">
                {verifiedReceipt.paymentId}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Razorpay Order ID</span>
              <span className="font-mono font-medium text-slate-800">
                {verifiedReceipt.orderId}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Link
              href="/coach"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
            >
              Go to Clients &amp; Onboard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/coach/pricing"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              View Billing &amp; Receipts
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/coach/pricing"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Plans &amp; Pricing
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Complete Your Payment
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Your upgraded client limit and Premium features unlock automatically after verified Razorpay payment.
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            razorpayMode === "live"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : razorpayMode === "test"
                ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {razorpayMode === "live"
            ? "Razorpay Live Gateway Ready"
            : razorpayMode === "test"
              ? "Razorpay Test Mode Ready"
              : "Razorpay Keys Required in backend/.env"}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Plan Selection & Details */}
        <div className="lg:col-span-7 space-y-5">
          {/* Plan Switcher */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              1. Selected Plan
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["pro", "scale"] as const).map((pid) => {
                const p = PAID_PLAN_DETAILS[pid];
                const active = selectedPlan === pid;
                const current = billing?.plan === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => handleSelectPlanTab(pid)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/15"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {p.name}
                      </span>
                      {current ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Active
                        </span>
                      ) : pid === "pro" ? (
                        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          Popular
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-xl font-extrabold text-slate-900">
                      ₹{p.priceInr}
                      <span className="text-xs font-normal text-slate-500">
                        {" "}
                        / month
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs font-semibold text-indigo-600">
                      {p.clientsLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Included Features */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Included in CoachOS {plan.name}
              </h2>
            </div>
            <p className="text-xs text-slate-500">{plan.tagline}</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
              {plan.features.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2 text-xs text-slate-700"
                >
                  <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Account Being Upgraded */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-xs space-y-2">
            <p className="font-semibold uppercase tracking-wider text-slate-400">
              Billing Account
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
              <span>
                <strong className="text-slate-900">
                  {authUser?.name ?? "Coach"}
                </strong>{" "}
                ({authUser?.email})
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                Current: {billing?.planInfo.name ?? "Freemium"} (
                {billing?.activeClientCount ?? 0}/{billing?.maxClients ?? 2} clients)
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Razorpay Payment Action */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-medium text-slate-500">Order Summary</p>
                <p className="text-base font-bold text-slate-900">
                  CoachOS {plan.name} Monthly
                </p>
              </div>
              <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                Razorpay
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>
                  {plan.name} Subscription ({plan.clientsLabel})
                </span>
                <span className="font-medium text-slate-900">
                  ₹{plan.priceInr}.00
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Commission on your client fees</span>
                <span className="font-medium text-emerald-600">₹0.00 (0%)</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-sm font-extrabold text-slate-900">
                <span>Total Payable Today</span>
                <span>₹{plan.priceInr}.00 INR</span>
              </div>
            </div>

            {/* Razorpay Configuration Guidance if API keys aren't set yet */}
            {!razorpayConfigured && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 space-y-2.5">
                <div className="flex items-start gap-2">
                  <KeyRound className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Razorpay API Keys Not Added Yet</p>
                    <p className="mt-0.5 text-[11px] text-amber-900/90 leading-relaxed">
                      Upgrades are strictly locked until a real Razorpay payment is
                      verified. Add your Razorpay Test or Live keys to{" "}
                      <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
                        backend/.env
                      </code>{" "}
                      and restart the Node.js server:
                    </p>
                  </div>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-2.5 text-[11px] text-emerald-300 font-mono">
{`RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_key_secret`}
                </pre>
                <a
                  href="https://dashboard.razorpay.com/app/keys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                >
                  Get free Razorpay Test Keys
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {statusMessage && (
              <div className="rounded-xl bg-indigo-50 border border-indigo-200 px-3.5 py-2.5 text-xs font-medium text-indigo-800 flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-xs font-medium text-rose-800 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p>{errorMsg}</p>
                  {errorCode === "RAZORPAY_NOT_CONFIGURED" && (
                    <p className="mt-1 text-[11px] text-rose-700">
                      Your plan stays on {billing?.planInfo.name ?? "Freemium"} until payment succeeds.
                    </p>
                  )}
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={processing || isAlreadyOnPlan}
              onClick={handlePayWithRazorpay}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition shadow-xs"
            >
              {processing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing with Razorpay...
                </>
              ) : isAlreadyOnPlan ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Already Active on {plan.name}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Pay ₹{plan.priceInr} Securely with Razorpay
                </>
              )}
            </button>

            <div className="space-y-2 pt-1 text-center">
              <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-500">
                {["UPI", "Google Pay", "PhonePe", "Paytm", "Cards", "Netbanking"].map(
                  (m) => (
                    <span
                      key={m}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5"
                    >
                      {m}
                    </span>
                  )
                )}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Secured by Razorpay. Plan unlocks only after server-side HMAC-SHA256
                payment signature verification.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CoachCheckoutPage() {
  return (
    <RoleGuard allow="coach">
      <Suspense
        fallback={
          <div className="py-20 text-center text-sm text-slate-500">
            Loading Razorpay checkout...
          </div>
        }
      >
        <CoachCheckoutInner />
      </Suspense>
    </RoleGuard>
  );
}
