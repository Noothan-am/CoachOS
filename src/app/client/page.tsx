"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LogOut,
  ClipboardList,
  TrendingUp,
  MessageSquare,
  User,
  Check,
  CheckCircle2,
  Circle,
  Play,
  Upload,
  Send,
  Paperclip,
  Clock,
  RefreshCw,
  Save,
  CreditCard,
  ShieldCheck,
  Utensils,
  Lock,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { api, API_ORIGIN, ClientPortalData } from "@/lib/api";
import { clearStoredSession, getStoredSession } from "@/lib/session";
import { NICHE_PACKS } from "@/data/mockData";
import { AttachmentPreview } from "@/components/AttachmentPreview";
import { DailyNutritionPanel } from "@/components/DailyNutritionPanel";
import { RoleGuard } from "@/components/RoleGuard";

type PortalTab = "plan" | "food" | "progress" | "messages" | "details";

function AuthenticatedClientPortal() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [portal, setPortal] = useState<ClientPortalData | null>(null);
  const [blockedError, setBlockedError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>("plan");

  // Plan tab state
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [doneTasks, setDoneTasks] = useState<Record<string, boolean>>({});
  const [uploadedClips, setUploadedClips] = useState<
    Record<string, { label: string; url: string }>
  >({});

  // Progress / Check-in form state
  const [metricInput, setMetricInput] = useState("");
  const [sessionsDone, setSessionsDone] = useState(4);
  const [winsInput, setWinsInput] = useState("");
  const [strugglesInput, setStrugglesInput] = useState("");
  const [checkInNotice, setCheckInNotice] = useState<string | null>(null);

  // Messaging state
  const [msgText, setMsgText] = useState("");
  const [msgAttachment, setMsgAttachment] = useState<{
    label: string;
    url: string;
  } | null>(null);
  const [uploadingMsgFile, setUploadingMsgFile] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Details edit state
  const [editGoal, setEditGoal] = useState("");
  const [editConstraints, setEditConstraints] = useState("");
  const [editEquipment, setEditEquipment] = useState("");
  const [detailsSaved, setDetailsSaved] = useState(false);

  const hydrateFromPortal = useCallback((data: ClientPortalData) => {
    setPortal(data);
    const latest =
      data.client.metricsHistory[data.client.metricsHistory.length - 1]?.primary;
    setMetricInput((prev) => (prev ? prev : String(latest ?? "")));
    setEditGoal(data.client.goal);
    setEditConstraints(data.client.injuriesOrConstraints);
    setEditEquipment(data.client.equipmentOrTools);
  }, []);

  const fetchPortal = useCallback(
    async (clientToken: string) => {
      try {
        const data = await api.portalMe(clientToken);
        setBlockedError(null);
        hydrateFromPortal(data);
      } catch (err) {
        const e = err as Error & { status?: number; code?: string };
        if (e.code === "NOT_ONBOARDED" || e.status === 403) {
          clearStoredSession();
          setBlockedError(
            e.message ||
              "Access blocked. Only clients onboarded by their coach can access this portal."
          );
          setPortal(null);
        } else if (e.status === 401) {
          clearStoredSession();
          router.replace("/client/login");
        }
      }
    },
    [hydrateFromPortal, router]
  );

  useEffect(() => {
    const session = getStoredSession();
    if (!session || session.role !== "client") return;
    setToken(session.token);
    fetchPortal(session.token);
  }, [fetchPortal]);

  // Live background sync (also enforces immediate revocation if coach blocks access!)
  useEffect(() => {
    if (!token) return;
    const interval = setInterval(() => {
      fetchPortal(token);
    }, 6000);
    return () => clearInterval(interval);
  }, [token, fetchPortal]);

  const handleSignOut = () => {
    clearStoredSession();
    router.push("/client/login");
  };

  if (blockedError) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 shadow-sm text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <Lock className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Access Blocked</h1>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              {blockedError}
            </p>
          </div>
          <button
            onClick={() => router.push("/client/login")}
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Back to Client Login
          </button>
        </div>
      </div>
    );
  }

  if (!portal || !token) {
    return (
      <div className="min-h-screen bg-[#FAFAFB] flex items-center justify-center text-sm text-slate-500">
        Loading your Client Portal...
      </div>
    );
  }

  const { client, coach, program, checkIns, messages } = portal;
  const nicheInfo = NICHE_PACKS[client.niche] ?? NICHE_PACKS.fitness;
  const activeDay = program?.days[selectedDayIdx] ?? program?.days[0];
  const latestMetric = client.metricsHistory[client.metricsHistory.length - 1];

  const handleToggleTask = async (taskId: string) => {
    const next = !doneTasks[taskId];
    setDoneTasks((prev) => ({ ...prev, [taskId]: next }));
    try {
      const updated = await api.portalLogTask(token, {
        taskId,
        completed: next,
        formClipUrl: uploadedClips[taskId]?.url,
      });
      setPortal(updated);
    } catch {
      // ignore
    }
  };

  const handleTaskUpload = async (
    taskId: string,
    taskName: string,
    file: File | null
  ) => {
    if (!file) return;
    try {
      const res = await api.uploadFile(file, token);
      const fullUrl = `${API_ORIGIN}${res.url}`;
      setUploadedClips((prev) => ({
        ...prev,
        [taskId]: { label: res.originalName, url: fullUrl },
      }));
      const updated = await api.portalLogTask(token, {
        taskId,
        taskName,
        completed: Boolean(doneTasks[taskId]),
        formClipUrl: fullUrl,
        formClipLabel: res.originalName,
      });
      setPortal(updated);
    } catch {
      // ignore
    }
  };

  const handleToggleHabit = async (habitId: string) => {
    try {
      const updated = await api.portalToggleHabit(token, habitId);
      setPortal(updated);
    } catch {
      // ignore
    }
  };

  const handleSubmitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!winsInput.trim()) return;
    try {
      const updated = await api.portalSubmitCheckIn(token, {
        primaryMetricValue: Number(metricInput) || 0,
        workoutsOrTasksCompleted: sessionsDone,
        wins: winsInput,
        struggles: strugglesInput,
      });
      setPortal(updated);
      setWinsInput("");
      setStrugglesInput("");
      setCheckInNotice("Weekly update sent! Your coach will review it shortly.");
      setTimeout(() => setCheckInNotice(null), 4000);
    } catch {
      // ignore
    }
  };

  const handleMessageFileUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingMsgFile(true);
    try {
      const res = await api.uploadFile(file, token);
      setMsgAttachment({
        label: res.originalName,
        url: `${API_ORIGIN}${res.url}`,
      });
    } finally {
      setUploadingMsgFile(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgText.trim() && !msgAttachment) return;
    setSendingMsg(true);
    try {
      const updated = await api.portalSendMessage(token, {
        text: msgText,
        attachmentLabel: msgAttachment?.label,
        attachmentUrl: msgAttachment?.url,
      });
      setPortal(updated);
      setMsgText("");
      setMsgAttachment(null);
    } finally {
      setSendingMsg(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await api.portalUpdateDetails(token, {
      goal: editGoal,
      injuriesOrConstraints: editConstraints,
      equipmentOrTools: editEquipment,
    });
    setPortal(updated);
    setDetailsSaved(true);
    setTimeout(() => setDetailsSaved(false), 2500);
  };

  const portalTabs: { id: PortalTab; label: string; icon: React.ElementType }[] = [
    { id: "plan", label: "My Plan", icon: ClipboardList },
    { id: "food", label: "Food & Calories", icon: Utensils },
    { id: "progress", label: "Progress", icon: TrendingUp },
    { id: "messages", label: "Coach Chat", icon: MessageSquare },
    { id: "details", label: "My Details", icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-slate-900 flex flex-col">
      {/* Standalone Client-Only Header (Zero Coach Dashboard links!) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white ${client.avatarColor}`}
            >
              {client.avatarInitials}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 leading-tight">
                {client.name}
              </p>
              <p className="text-[11px] text-slate-500">
                Coached by {coach.name} ({coach.handle})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchPortal(token)}
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition"
              title="Refresh updates from coach"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="mx-auto max-w-4xl px-4 sm:px-6 flex gap-1 overflow-x-auto pb-2.5">
          {portalTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium shrink-0 transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* TAB 1: MY PLAN */}
        {activeTab === "plan" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {coach.nicheLabel} · Active Plan
                </p>
                <h1 className="text-lg font-bold text-slate-900 mt-0.5">
                  {program?.title ?? "Personal Coaching Plan"}
                </h1>
              </div>
              <button
                onClick={() => setActiveTab("messages")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 self-start sm:self-auto"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Ask {coach.name.split(" ")[0]}
              </button>
            </div>

            {program && program.days.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {program.days.map((d, idx) => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDayIdx(idx)}
                    className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      idx === selectedDayIdx
                        ? "bg-slate-900 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {d.dayLabel}
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200/80 bg-white divide-y divide-slate-100">
              {!activeDay || activeDay.tasks.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  Your coach hasn&apos;t added steps to your plan yet. Check back soon or message {coach.name.split(" ")[0]}.
                </div>
              ) : null}
              {activeDay?.tasks.map((task) => {
                const checked = Boolean(doneTasks[task.id]);
                return (
                  <div key={task.id} className="p-4 sm:p-5 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        onClick={() => handleToggleTask(task.id)}
                        className="flex items-start gap-3 text-left flex-1"
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            checked
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <div>
                          <p
                            className={`text-sm font-semibold ${
                              checked
                                ? "line-through text-slate-400"
                                : "text-slate-900"
                            }`}
                          >
                            {task.name}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {task.sets} × {task.repsOrDuration}
                            {task.restSeconds > 0
                              ? ` · ${task.restSeconds}s rest`
                              : ""}
                            {task.cue ? ` — ${task.cue}` : ""}
                          </p>
                        </div>
                      </button>

                      {task.videoUrl && (
                        <a
                          href={task.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
                        >
                          <Play className="h-3 w-3" />
                          Demo
                        </a>
                      )}
                    </div>

                    <div className="pl-8">
                      {uploadedClips[task.id] ? (
                        <a
                          href={uploadedClips[task.id].url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium text-emerald-700 underline"
                        >
                          ✓ Uploaded: {uploadedClips[task.id].label}
                        </a>
                      ) : (
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          Upload form clip / photo for coach
                          <input
                            type="file"
                            accept="video/*,image/*,.pdf"
                            className="hidden"
                            onChange={(e) => {
                              handleTaskUpload(
                                task.id,
                                task.name,
                                e.target.files?.[0] ?? null
                              );
                              e.target.value = "";
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Daily Habits
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {client.habits.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => handleToggleHabit(h.id)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${
                      h.completed
                        ? "border-emerald-200 bg-emerald-50/50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {h.completed ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-slate-300" />
                      )}
                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          {h.label}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {h.target}
                        </span>
                      </span>
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {h.streak}d streak
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DAILY FOOD & CALORIES */}
        {activeTab === "food" && (
          <DailyNutritionPanel
            mode="client"
            clientId={client.id}
            clientToken={token}
            clientName={client.name}
          />
        )}

        {/* TAB 3: PROGRESS */}
        {activeTab === "progress" && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Your {nicheInfo.primaryMetricName} Progress
                  </h2>
                  <p className="text-xs text-slate-500">
                    Updated automatically whenever you send a weekly check-in
                  </p>
                </div>
                <span className="text-lg font-bold text-slate-900">
                  {latestMetric?.primary ?? "—"} {nicheInfo.primaryMetricUnit}
                </span>
              </div>
              {client.metricsHistory.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-400">
                  No updates logged yet. Submit your first weekly update below to start tracking your progress graph.
                </p>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={client.metricsHistory}>
                      <defs>
                        <linearGradient id="portalGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0f172a" stopOpacity={0.14} />
                          <stop offset="95%" stopColor="#0f172a" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis
                        domain={["auto", "auto"]}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        width={38}
                      />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="primary"
                        name={nicheInfo.primaryMetricName}
                        stroke="#0f172a"
                        strokeWidth={2}
                        fill="url(#portalGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmitCheckIn}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Send Weekly Update to {coach.name.split(" ")[0]}
                </h2>
                <p className="text-xs text-slate-500">
                  Log your latest number and let your coach know how the week went.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Current {nicheInfo.primaryMetricName} (
                    {nicheInfo.primaryMetricUnit})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={metricInput}
                    onChange={(e) => setMetricInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Sessions Completed This Week
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={7}
                    value={sessionsDone}
                    onChange={(e) => setSessionsDone(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Biggest Win / Highlight *
                </label>
                <textarea
                  rows={2}
                  required
                  value={winsInput}
                  onChange={(e) => setWinsInput(e.target.value)}
                  placeholder="What went well this week?"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Any Question or Struggle? (Optional)
                </label>
                <textarea
                  rows={2}
                  value={strugglesInput}
                  onChange={(e) => setStrugglesInput(e.target.value)}
                  placeholder="Anything your coach should adjust?"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              {checkInNotice && (
                <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700">
                  {checkInNotice}
                </p>
              )}
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                Submit Weekly Update
              </button>
            </form>

            {checkIns.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Past Updates & Coach Replies
                </h2>
                {checkIns.map((chk) => (
                  <div
                    key={chk.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">
                        {chk.weekLabel} · {chk.primaryMetricValue}{" "}
                        {nicheInfo.primaryMetricUnit}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          chk.status === "reviewed"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {chk.status === "reviewed"
                          ? "Coach Replied"
                          : "Waiting for Coach"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{chk.wins}</p>
                    {chk.coachFeedback && (
                      <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3.5 text-xs text-slate-800">
                        <p className="font-bold text-indigo-800 mb-1">
                          {coach.name}&apos;s Feedback
                        </p>
                        <p>{chk.coachFeedback.text}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: COACH CHAT */}
        {activeTab === "messages" && (
          <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden flex flex-col min-h-[540px] w-full max-w-full">
            <div className="border-b border-slate-100 px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/60">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                  {coach.name
                    .split(" ")
                    .map((s) => s[0])
                    .join("")}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {coach.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {coach.handle} · {coach.email}
                  </p>
                </div>
              </div>
              {coach.officeHours?.enabled && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-[11px] font-medium text-slate-600 max-w-full">
                  <Clock className="h-3 w-3 shrink-0 text-slate-400" />
                  <span className="truncate">
                    Hours: {coach.officeHours.days} ({coach.officeHours.startTime}
                    –{coach.officeHours.endTime})
                  </span>
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-3 max-h-[420px]">
              {messages.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  Send a message to {coach.name} anytime!
                </p>
              ) : (
                messages.map((msg) => {
                  if (msg.sender === "system") {
                    return (
                      <p
                        key={msg.id}
                        className="mx-auto max-w-full sm:max-w-md rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2 text-center text-[11px] text-slate-500 break-words"
                      >
                        {msg.text}
                      </p>
                    );
                  }
                  const isClient = msg.sender === "client";
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col min-w-0 ${
                        isClient ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words ${
                          isClient
                            ? "bg-slate-900 text-white rounded-br-sm"
                            : "bg-slate-100 text-slate-800 rounded-bl-sm"
                        }`}
                      >
                        {msg.text && <p className="break-words">{msg.text}</p>}
                        <AttachmentPreview
                          label={msg.attachmentLabel}
                          url={msg.attachmentUrl}
                          darkBubble={isClient}
                        />
                      </div>
                      <span className="mt-1 px-1 text-[10px] text-slate-400">
                        {isClient ? "You" : coach.name.split(" ")[0]} ·{" "}
                        {msg.timestamp}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handleSendMessage}
              className="border-t border-slate-100 p-3 sm:p-4 space-y-2 bg-white"
            >
              {uploadingMsgFile && (
                <p className="text-xs text-slate-500">Uploading file...</p>
              )}
              {msgAttachment && (
                <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-700">
                  <span className="flex items-center gap-1.5 truncate">
                    <Paperclip className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{msgAttachment.label}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMsgAttachment(null)}
                    className="text-slate-400 hover:text-slate-800 ml-2 shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2 min-w-0">
                <label
                  className="rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50 hover:text-slate-900 cursor-pointer shrink-0"
                  title="Attach photo, video, or file"
                >
                  <Paperclip className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*,video/*,.pdf,.doc,.docx"
                    className="hidden"
                    onChange={(e) => {
                      handleMessageFileUpload(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                  />
                </label>
                <input
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder={`Message ${coach.name.split(" ")[0]}...`}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingMsg || uploadingMsgFile}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 5: MY DETAILS */}
        {activeTab === "details" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <CreditCard className="h-3.5 w-3.5" />
                  Membership Details
                </div>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Name</span>
                    <span className="font-semibold text-slate-900">
                      {client.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email</span>
                    <span className="font-medium text-slate-800">
                      {client.email}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Plan Tier</span>
                    <span className="font-semibold text-slate-900">
                      {client.tier} (${client.monthlyFee}/mo)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Joined</span>
                    <span className="text-slate-800">{client.joinedDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Next Billing</span>
                    <span className="text-slate-800">
                      {client.nextBillingDate}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Adherence</span>
                    <span className="font-semibold text-emerald-600">
                      {client.adherenceScore}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Your Assigned Coach
                  </div>
                  <p className="text-base font-bold text-slate-900">
                    {coach.name}{" "}
                    <span className="text-xs font-medium text-slate-500">
                      {coach.handle}
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {coach.bio}
                  </p>
                  <p className="text-xs text-slate-500">Email: {coach.email}</p>
                </div>
                <button
                  onClick={() => setActiveTab("messages")}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Message {coach.name.split(" ")[0]}
                </button>
              </div>
            </div>

            <form
              onSubmit={handleSaveDetails}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  My Goals & Preferences
                </h2>
                <p className="text-xs text-slate-500">
                  Keep these up to date so your coach can tailor your plan accurately.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Primary Goal
                </label>
                <input
                  value={editGoal}
                  onChange={(e) => setEditGoal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Injuries / Constraints / Diet Notes
                  </label>
                  <input
                    value={editConstraints}
                    onChange={(e) => setEditConstraints(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Equipment / Tools Available
                  </label>
                  <input
                    value={editEquipment}
                    onChange={(e) => setEditEquipment(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                {detailsSaved ? (
                  <span className="text-xs font-semibold text-emerald-600">
                    ✓ Saved & synced to your coach!
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">
                    Synced automatically with {coach.name}
                  </span>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ClientPortalRoute() {
  return (
    <RoleGuard allow="client">
      <AuthenticatedClientPortal />
    </RoleGuard>
  );
}
