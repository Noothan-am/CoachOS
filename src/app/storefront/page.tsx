"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { NicheId } from "@/types/coach";

export default function StorefrontPage() {
  const [coach, setCoach] = useState<{
    name: string;
    handle: string;
    bio: string;
    niche: NicheId;
  } | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [niche, setNiche] = useState<NicheId>("fitness");
  const [goal, setGoal] = useState("");
  const [constraints, setConstraints] = useState("");
  const [equipment, setEquipment] = useState("");
  const [waiverSigned, setWaiverSigned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneEmail, setDoneEmail] = useState<string | null>(null);

  useEffect(() => {
    api
      .storefrontInfo()
      .then((res) => {
        if (res.coach) {
          setCoach(res.coach);
          setNiche(res.coach.niche);
        }
      })
      .catch(() => {});
  }, []);

  const coachName = coach?.name || "CoachOS";
  const coachHandle = coach?.handle || "@coach";
  const coachBio =
    coach?.bio || "Apply below to join coaching and get access to your personal client portal.";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password.trim() || !waiverSigned) return;
    setError(null);
    setSubmitting(true);
    try {
      await api.checkoutStorefront({
        niche,
        name: name.trim(),
        email: email.trim(),
        goal: goal.trim(),
        tier: "1:1 Elite",
        monthlyFee: 0,
        injuriesOrConstraints: constraints.trim() || "None reported",
        equipmentOrTools: equipment.trim() || "Standard setup",
        waiverSigned: true,
        provider: "stripe_mock",
        password: password.trim(),
      });
      setDoneEmail(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit application.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] py-8 px-4 sm:px-6 space-y-6">
      <div className="mx-auto max-w-2xl flex items-center justify-between text-xs text-slate-500">
        <Link href="/" className="font-medium hover:text-slate-900">
          ← Back to Home
        </Link>
        <Link href="/client/login" className="font-medium hover:text-slate-900">
          Already onboarded? Client Sign In →
        </Link>
      </div>

      <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="bg-slate-950 px-6 py-8 sm:px-8 text-white">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-extrabold">
              {coachName
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">
                Apply for Coaching with {coachName}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                {coachHandle} · {coachBio}
              </p>
            </div>
          </div>
        </div>

        {doneEmail ? (
          <div className="p-8 sm:p-10 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Application Submitted!
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Your account (<strong>{doneEmail}</strong>) is waiting for coach
              onboarding approval. Once approved, you can sign in to the Client Portal.
            </p>
            <div className="pt-2">
              <Link
                href={`/client/login?email=${encodeURIComponent(doneEmail)}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Go to Client Login
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Create Portal Password *
                </label>
                <input
                  required
                  minLength={4}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Coaching Track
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
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Your Main Goal *
              </label>
              <input
                required
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="What do you want to achieve?"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Injuries / Constraints / Diet Notes
                </label>
                <input
                  value={constraints}
                  onChange={(e) => setConstraints(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Equipment / Setup Available
                </label>
                <input
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 cursor-pointer text-xs text-slate-600">
              <input
                type="checkbox"
                required
                checked={waiverSigned}
                onChange={(e) => setWaiverSigned(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300"
              />
              <span>
                I confirm my intake details are accurate and understand my portal
                access will unlock once approved by my coach.
              </span>
            </label>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting ? "Submitting..." : "Submit Application"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
