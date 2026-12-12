"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  ChevronRight,
  X,
  UserCheck,
  ShieldBan,
  Crown,
  Lock,
} from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";
import { NICHE_PACKS } from "@/data/mockData";
import { ClientProfile, NicheId } from "@/types/coach";
import { ClientDetailModal } from "@/components/ClientDetailModal";
import { RoleGuard } from "@/components/RoleGuard";

const CATEGORY_LABELS: Record<NicheId, string> = {
  fitness: "Fitness",
  career: "Career",
  tutor: "Study",
};

function CoachClientsDashboard() {
  const router = useRouter();
  const {
    clients,
    checkIns,
    billing,
    addClient,
    setClientOnboarding,
    setActiveNiche,
  } = useCoachStore();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | NicheId | "pending">(
    "all"
  );
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add & Onboard Client form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newCategory, setNewCategory] = useState<NicheId>("fitness");
  const [newGoal, setNewGoal] = useState("");
  const [newFee, setNewFee] = useState("");
  const [newStartingMetric, setNewStartingMetric] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  const filteredClients = clients.filter((c) => {
    const matchesCat =
      categoryFilter === "all"
        ? true
        : categoryFilter === "pending"
          ? c.onboarded === false
          : c.niche === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.goal.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const totalMonthly = clients
    .filter((c) => c.onboarded !== false)
    .reduce((sum, c) => sum + c.monthlyFee, 0);
  const pendingApprovalCount = clients.filter((c) => c.onboarded === false).length;
  const pendingUpdatesCount = checkIns.filter((c) => c.status === "pending").length;

  const onboardedClientsCount = clients.filter((c) => c.onboarded !== false).length;
  const maxClients = billing?.maxClients ?? 2;
  const activeClientCount = billing?.activeClientCount ?? onboardedClientsCount;
  const isAtClientLimit = activeClientCount >= maxClients;

  const flashClientLimitPricing = () => {
    router.push("/coach/pricing?reason=client_limit");
  };

  const handleOpenAddClient = () => {
    if (isAtClientLimit) {
      flashClientLimitPricing();
      return;
    }
    setCreateError(null);
    setShowAddModal(true);
  };

  const handleApproveClient = (clientId: string) => {
    if (isAtClientLimit) {
      flashClientLimitPricing();
      return;
    }
    setClientOnboarding(clientId, true);
  };

  const selectedClient: ClientProfile | undefined = clients.find(
    (c) => c.id === selectedClientId
  );

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) return;
    setCreateError(null);
    try {
      setActiveNiche(newCategory);
      const created = await addClient({
        niche: newCategory,
        name: newName,
        email: newEmail,
        password: newPassword.trim(),
        goal: newGoal,
        tier: "1:1 Elite",
        monthlyFee: Number(newFee) || 0,
        injuriesOrConstraints: "None reported",
        equipmentOrTools: "Standard",
        startingMetric: newStartingMetric.trim()
          ? Number(newStartingMetric)
          : undefined,
      });
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewGoal("");
      setNewFee("");
      setNewStartingMetric("");
      setShowAddModal(false);
      setSelectedClientId(created.id);
    } catch (err) {
      const apiErr = err as Error & { status?: number; code?: string };
      if (apiErr?.status === 402 || apiErr?.code === "CLIENT_LIMIT_REACHED") {
        setShowAddModal(false);
        router.push("/coach/pricing?reason=client_limit");
        return;
      }
      setCreateError(err instanceof Error ? err.message : "Could not onboard client");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Your Clients
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {clients.filter((c) => c.onboarded !== false).length} onboarded ·{" "}
            <span className="font-medium text-slate-700">
              ${totalMonthly.toLocaleString()}/mo
            </span>
            {pendingApprovalCount > 0 && (
              <>
                {" "}
                ·{" "}
                <span className="font-semibold text-amber-600">
                  {pendingApprovalCount} waiting for onboarding
                </span>
              </>
            )}
            {pendingUpdatesCount > 0 && (
              <>
                {" "}
                ·{" "}
                <span className="font-medium text-indigo-600">
                  {pendingUpdatesCount} updates ready
                </span>
              </>
            )}
          </p>
        </div>

        <button
          onClick={handleOpenAddClient}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition self-start sm:self-auto ${
            isAtClientLimit
              ? "bg-indigo-600 hover:bg-indigo-700"
              : "bg-slate-900 hover:bg-slate-800"
          }`}
        >
          {isAtClientLimit ? (
            <Crown className="h-4 w-4" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          Onboard New Client
        </button>
      </div>

      {/* Live Plan Usage & Freemium Info Strip */}
      {billing && (
        <div
          className={`rounded-2xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isAtClientLimit
              ? "border-amber-200 bg-amber-50/80"
              : !billing.premiumUnlocked
                ? "border-slate-200 bg-white"
                : "border-indigo-200/80 bg-indigo-50/40"
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5 text-xs">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                isAtClientLimit
                  ? "bg-amber-100 text-amber-700"
                  : billing.premiumUnlocked
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-700"
              }`}
            >
              {billing.premiumUnlocked ? (
                <Crown className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
            </div>
            <div>
              <p className="font-semibold text-slate-900">
                {billing.planInfo.name} Plan ({billing.planInfo.billingLabel}) ·{" "}
                <span className={isAtClientLimit ? "text-amber-700" : "text-indigo-700"}>
                  {billing.activeClientCount} / {billing.maxClients} clients used
                </span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isAtClientLimit
                  ? "Limit reached — upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to add more."
                  : !billing.premiumUnlocked
                    ? "Freemium includes max 2 clients & basic features. Upgrade for Daily Food/Calories, custom plans & attachments."
                    : "All Premium features unlocked — Daily Food & Calories, custom per-client plans, media & voice notes."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {billing.plan !== "scale" && (
              <Link
                href={
                  billing.plan === "free"
                    ? "/coach/checkout?plan=pro"
                    : "/coach/checkout?plan=scale"
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition"
              >
                <Crown className="h-3.5 w-3.5" />
                {billing.plan === "free"
                  ? "Upgrade (₹250/mo)"
                  : "Upgrade to Scale (₹500/mo)"}
              </Link>
            )}
            <Link
              href="/coach/pricing"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              View Plans
            </Link>
          </div>
        </div>
      )}

      {/* Search + Category / Pending Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients by name or email..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: "all", label: "All" },
              {
                id: "pending",
                label:
                  pendingApprovalCount > 0
                    ? `Blocked / Pending (${pendingApprovalCount})`
                    : "Blocked / Pending",
              },
              { id: "fitness", label: "Fitness" },
              { id: "career", label: "Career" },
              { id: "tutor", label: "Study" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setCategoryFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                categoryFilter === f.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Client List with Onboard / Block Controls */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white divide-y divide-slate-100">
        {filteredClients.length === 0 ? (
          <div className="py-14 text-center text-sm text-slate-500">
            No clients found. Click <strong>Onboard New Client</strong> to add one.
          </div>
        ) : (
          filteredClients.map((client) => {
            const nicheInfo = NICHE_PACKS[client.niche];
            const latest =
              client.metricsHistory[client.metricsHistory.length - 1];
            const hasPendingCheckIn = checkIns.some(
              (c) => c.clientId === client.id && c.status === "pending"
            );
            const isOnboarded = client.onboarded !== false;

            return (
              <div
                key={client.id}
                onClick={() => setSelectedClientId(client.id)}
                className="cursor-pointer px-5 py-4 hover:bg-slate-50/80 transition flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${client.avatarColor}`}
                  >
                    {client.avatarInitials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">
                        {client.name}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {CATEGORY_LABELS[client.niche]}
                      </span>
                      {!isOnboarded ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          Blocked · Not Onboarded
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Onboarded
                        </span>
                      )}
                      {hasPendingCheckIn && isOnboarded && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-600">
                          New update
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500 mt-0.5 max-w-md">
                      {client.email} · {client.goal}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {!isOnboarded ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleApproveClient(client.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Approve & Onboard
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setClientOnboarding(client.id, false);
                      }}
                      className="hidden md:inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition"
                      title="Block client from signing into Client Portal"
                    >
                      <ShieldBan className="h-3 w-3" />
                      Block
                    </button>
                  )}

                  <div className="hidden sm:block text-right min-w-[70px]">
                    <p className="text-sm font-semibold text-slate-900">
                      {latest?.primary ?? "—"} {nicheInfo.primaryMetricUnit}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {nicheInfo.primaryMetricName}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Client Workspace Drawer */}
      {selectedClient && (
        <ClientDetailModal
          client={selectedClient}
          onClose={() => setSelectedClientId(null)}
        />
      )}

      {/* Onboard New Client Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setShowAddModal(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Onboard a New Client
                </h2>
                <p className="text-xs text-slate-500">
                  Unlocks their Client Portal login at /client/login immediately.
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateClient} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Client Name *
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Client's full name"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Client Email *
                  </label>
                  <input
                    required
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Portal Password *
                  </label>
                  <input
                    required
                    minLength={4}
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Set login password"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Type
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as NicheId)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="fitness">Fitness</option>
                    <option value="career">Career</option>
                    <option value="tutor">Study</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Fee ($/mo)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newFee}
                    onChange={(e) => setNewFee(e.target.value)}
                    placeholder="0"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Start {NICHE_PACKS[newCategory].primaryMetricUnit}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={newStartingMetric}
                    onChange={(e) => setNewStartingMetric(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Main Goal
                </label>
                <input
                  value={newGoal}
                  onChange={(e) => setNewGoal(e.target.value)}
                  placeholder="Client's primary goal"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              {createError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {createError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Onboard Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CoachDashboardPage() {
  return (
    <RoleGuard allow="coach">
      <CoachClientsDashboard />
    </RoleGuard>
  );
}
