"use client";

import React, { useState } from "react";
import {
  X,
  Send,
  CheckCircle2,
  Circle,
  Play,
  Mic,
  TrendingUp,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Check,
  Lock,
  Paperclip,
  UserCheck,
  ShieldBan,
  Crown,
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
import { ClientProfile, ProgramTask } from "@/types/coach";
import { NICHE_PACKS } from "@/data/mockData";
import { useCoachStore } from "@/context/CoachStore";
import { api, API_ORIGIN } from "@/lib/api";
import { AttachmentPreview } from "@/components/AttachmentPreview";
import { DailyNutritionPanel } from "@/components/DailyNutritionPanel";

export function ClientDetailModal({
  client,
  onClose,
}: {
  client: ClientProfile;
  onClose: () => void;
}) {
  const {
    clients,
    programs,
    checkIns,
    messages,
    billing,
    openPricingModal,
    toggleClientHabit,
    submitCheckInReview,
    sendChatMessage,
    setClientOnboarding,
    assignClientProgram,
    createProgram,
    cloneProgramForClient,
    addProgramDay,
    addProgramTask,
    updateProgramTask,
    removeProgramTask,
  } = useCoachStore();

  const [activeTab, setActiveTab] = useState<
    "progress" | "plan" | "food" | "chat"
  >("progress");
  const [feedbackText, setFeedbackText] = useState("");
  const [voiceAttached, setVoiceAttached] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [coachAttachment, setCoachAttachment] = useState<{
    label: string;
    url: string;
  } | null>(null);
  const [uploadingCoachFile, setUploadingCoachFile] = useState(false);

  // Per-client Plan editor states
  const [planNotice, setPlanNotice] = useState<string | null>(null);
  const [creatingBlankPlan, setCreatingBlankPlan] = useState(false);
  const [blankPlanTitle, setBlankPlanTitle] = useState("");

  const [addingDay, setAddingDay] = useState(false);
  const [newDayLabel, setNewDayLabel] = useState("");

  const [addingStepDayId, setAddingStepDayId] = useState<string | null>(null);
  const [newStepName, setNewStepName] = useState("");
  const [newStepSets, setNewStepSets] = useState("3");
  const [newStepReps, setNewStepReps] = useState("10 reps");
  const [newStepVideo, setNewStepVideo] = useState("");
  const [newStepCue, setNewStepCue] = useState("");

  const [editingTask, setEditingTask] = useState<{
    dayId: string;
    task: ProgramTask;
  } | null>(null);
  const [editName, setEditName] = useState("");
  const [editSets, setEditSets] = useState("3");
  const [editReps, setEditReps] = useState("");
  const [editRest, setEditRest] = useState("60");
  const [editVideo, setEditVideo] = useState("");
  const [editCue, setEditCue] = useState("");

  const nicheInfo = NICHE_PACKS[client.niche];
  const assignedProgram = programs.find((p) => p.id === client.programId);
  const clientsOnThisPlan = assignedProgram
    ? clients.filter((c) => c.programId === assignedProgram.id)
    : [];
  const isSharedPlan = clientsOnThisPlan.length > 1;
  const firstName = client.name.split(" ")[0];
  const isPremium = billing?.premiumUnlocked ?? false;
  const isAtClientLimit =
    billing !== null && billing.activeClientCount >= billing.maxClients;

  const pendingCheckIn = checkIns.find(
    (c) => c.clientId === client.id && c.status === "pending"
  );
  const thread = messages.filter((m) => m.clientId === client.id);

  const latestMetric = client.metricsHistory[client.metricsHistory.length - 1];
  const firstMetric = client.metricsHistory[0];
  const delta =
    latestMetric && firstMetric
      ? Number((latestMetric.primary - firstMetric.primary).toFixed(1))
      : 0;

  const flashNotice = (text: string) => {
    setPlanNotice(text);
    setTimeout(() => setPlanNotice(null), 3500);
  };

  /**
   * Ensures any edit made inside this client's drawer ONLY modifies this client's personal plan
   * on Premium tiers. On Freemium, edits apply to the coach's 1 included shared plan directly.
   */
  const resolvePersonalPlanTarget = async (
    dayId?: string,
    taskId?: string
  ): Promise<{ programId: string; dayId?: string; taskId?: string } | null> => {
    if (!assignedProgram) return null;
    if (!isSharedPlan || !isPremium) {
      return { programId: assignedProgram.id, dayId, taskId };
    }
    const cloned = await cloneProgramForClient(assignedProgram.id, client.id);
    if (!cloned) return null;
    flashNotice(`Created a private copy just for ${firstName} — other clients stay untouched.`);
    return {
      programId: cloned.programId,
      dayId: dayId ? cloned.dayIdMap[dayId] ?? dayId : undefined,
      taskId: taskId ? cloned.taskIdMap[taskId] ?? taskId : undefined,
    };
  };

  const handleMakePersonalCopy = async () => {
    if (!assignedProgram) return;
    if (!isPremium) {
      openPricingModal({
        title: "Per-Client Personal Plans is a Premium Feature",
        reason:
          "Freemium includes 1 shared coaching plan. Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to clone private custom plans per client.",
        feature: "Per-Client Personal Plans",
      });
      return;
    }
    const cloned = await cloneProgramForClient(assignedProgram.id, client.id);
    if (cloned) {
      flashNotice(`Personal plan created for ${firstName}!`);
    }
  };

  const handleCreatePersonalPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blankPlanTitle.trim()) return;
    await createProgram({
      title: blankPlanTitle.trim(),
      niche: client.niche,
      durationWeeks: 8,
      firstDayLabel: "Day 1 — Core Session",
      clientId: client.id,
    });
    setBlankPlanTitle("");
    setCreatingBlankPlan(false);
    flashNotice(`Assigned new personal plan to ${firstName}.`);
  };

  const handleAddDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDayLabel.trim() || !assignedProgram) return;
    const target = await resolvePersonalPlanTarget();
    if (!target) return;
    await addProgramDay(target.programId, newDayLabel.trim());
    setNewDayLabel("");
    setAddingDay(false);
  };

  const handleAddStep = async (e: React.FormEvent, dayId: string) => {
    e.preventDefault();
    if (!newStepName.trim()) return;
    const target = await resolvePersonalPlanTarget(dayId);
    if (!target?.dayId) return;
    await addProgramTask(target.programId, target.dayId, {
      name: newStepName.trim(),
      category: "Custom",
      sets: Number(newStepSets) || 3,
      repsOrDuration: newStepReps.trim() || "10 reps",
      restSeconds: 60,
      videoUrl: newStepVideo.trim(),
      cue: newStepCue.trim() || "Focus on clean form.",
    });
    setNewStepName("");
    setNewStepSets("3");
    setNewStepReps("10 reps");
    setNewStepVideo("");
    setNewStepCue("");
    setAddingStepDayId(null);
  };

  const startEditTask = (dayId: string, task: ProgramTask) => {
    setEditingTask({ dayId, task });
    setEditName(task.name);
    setEditSets(String(task.sets));
    setEditReps(task.repsOrDuration);
    setEditRest(String(task.restSeconds));
    setEditVideo(task.videoUrl);
    setEditCue(task.cue);
  };

  const handleSaveTaskEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editName.trim()) return;
    const target = await resolvePersonalPlanTarget(
      editingTask.dayId,
      editingTask.task.id
    );
    if (!target?.dayId || !target?.taskId) return;
    await updateProgramTask(target.programId, target.dayId, target.taskId, {
      name: editName.trim(),
      sets: Number(editSets) || 1,
      repsOrDuration: editReps.trim() || "10 reps",
      restSeconds: Number(editRest) || 0,
      videoUrl: editVideo.trim(),
      cue: editCue.trim(),
    });
    setEditingTask(null);
  };

  const handleDeleteTask = async (dayId: string, taskId: string) => {
    const target = await resolvePersonalPlanTarget(dayId, taskId);
    if (!target?.dayId || !target?.taskId) return;
    await removeProgramTask(target.programId, target.dayId, target.taskId);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingCheckIn) return;
    submitCheckInReview(pendingCheckIn.id, {
      text:
        feedbackText.trim() ||
        "Great job this week! Keep going steady and let me know if you need any tweaks.",
      mediaType: voiceAttached ? "voice" : undefined,
      mediaDurationSec: voiceAttached ? 35 : undefined,
    });
    setFeedbackText("");
    setVoiceAttached(false);
  };

  const handleCoachFileUpload = async (file: File | null) => {
    if (!file) return;
    if (!isPremium) {
      openPricingModal({
        title: "Media & File Attachments is a Premium Feature",
        reason:
          "Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to send photos, videos, and PDF attachments in chat.",
        feature: "Media & File Attachments",
      });
      return;
    }
    setUploadingCoachFile(true);
    try {
      const res = await api.uploadFile(file);
      setCoachAttachment({
        label: res.originalName,
        url: `${API_ORIGIN}${res.url}`,
      });
    } catch (err) {
      const apiErr = err as Error & { status?: number; code?: string };
      if (apiErr?.status === 402 || apiErr?.code === "PREMIUM_REQUIRED") {
        openPricingModal({
          title: "Media & File Attachments is a Premium Feature",
          reason: apiErr.message,
          feature: "Media & File Attachments",
        });
      }
    } finally {
      setUploadingCoachFile(false);
    }
  };

  const handleChatSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() && !coachAttachment) return;
    sendChatMessage(client.id, "coach", chatInput, coachAttachment ?? undefined);
    setChatInput("");
    setCoachAttachment(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl overflow-hidden">
        {/* Calm Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${client.avatarColor}`}
            >
              {client.avatarInitials}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {client.name}
              </h2>
              <p className="text-xs text-slate-500 truncate">{client.goal}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 shrink-0"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean 4-Tab Switcher */}
        <div className="flex border-b border-slate-100 px-6 gap-5 overflow-x-auto">
          {(
            [
              {
                id: "progress",
                label: pendingCheckIn ? "Progress · 1 New" : "Progress",
              },
              { id: "plan", label: "Plan" },
              { id: "food", label: "Food" },
              { id: "chat", label: `Messages (${thread.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`py-3 text-sm font-medium border-b-2 transition inline-flex items-center gap-1.5 shrink-0 ${
                activeTab === t.id
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
              {t.id === "food" && !isPremium && (
                <Lock className="h-3 w-3 text-amber-600" />
              )}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: PROGRESS + CHECK-IN + HABITS */}
          {activeTab === "progress" && (
            <>
              {pendingCheckIn && (
                <form
                  onSubmit={handleReviewSubmit}
                  className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-700">
                      New {pendingCheckIn.weekLabel}
                    </span>
                    <span className="text-xs text-slate-500">
                      {pendingCheckIn.submittedAt}
                    </span>
                  </div>
                  <div className="space-y-1.5 text-sm text-slate-700">
                    <p>
                      <strong className="text-slate-900">Win:</strong>{" "}
                      {pendingCheckIn.wins}
                    </p>
                    <p>
                      <strong className="text-slate-900">Question:</strong>{" "}
                      {pendingCheckIn.struggles}
                    </p>
                  </div>
                  <textarea
                    rows={2}
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Write a quick reply..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isPremium) {
                          openPricingModal({
                            title: "Voice Note Replies is a Premium Feature",
                            reason:
                              "Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to send voice note replies on client check-ins.",
                            feature: "Voice Note Replies",
                          });
                          return;
                        }
                        setVoiceAttached((v) => !v);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        voiceAttached
                          ? "bg-indigo-600 text-white"
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {!isPremium ? (
                        <Lock className="h-3 w-3 text-amber-600" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" />
                      )}
                      {voiceAttached
                        ? "Voice Note Attached (0:35)"
                        : "Attach Voice Note"}
                      {!isPremium && (
                        <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-800">
                          PRO
                        </span>
                      )}
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
                    >
                      Send Feedback
                    </button>
                  </div>
                </form>
              )}

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-slate-500" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      {nicheInfo.primaryMetricName}
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-bold text-slate-900">
                      {latestMetric?.primary ?? "—"} {nicheInfo.primaryMetricUnit}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      ({delta > 0 ? `+${delta}` : delta})
                    </span>
                  </div>
                </div>
                {client.metricsHistory.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-400">
                    No metrics logged yet. Progress chart appears once {firstName} submits their first weekly update.
                  </p>
                ) : (
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={client.metricsHistory}>
                        <defs>
                          <linearGradient
                            id="simpleMetric"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="5%"
                              stopColor="#0f172a"
                              stopOpacity={0.14}
                            />
                            <stop
                              offset="95%"
                              stopColor="#0f172a"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="week"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                        />
                        <YAxis
                          domain={["auto", "auto"]}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          width={36}
                        />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="primary"
                          name={nicheInfo.primaryMetricName}
                          stroke="#0f172a"
                          strokeWidth={2}
                          fill="url(#simpleMetric)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Daily Habits
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {client.habits.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => toggleClientHabit(client.id, h.id)}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                        h.completed
                          ? "border-emerald-200 bg-emerald-50/50"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {h.completed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Circle className="h-4 w-4 text-slate-300" />
                        )}
                        <div>
                          <p className="text-xs font-semibold text-slate-900">
                            {h.label}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {h.target}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-slate-500">
                        {h.streak}d
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600 space-y-1.5">
                <p>
                  <strong className="text-slate-800">Notes & Constraints:</strong>{" "}
                  {client.injuriesOrConstraints}
                </p>
                <p>
                  <strong className="text-slate-800">Plan & Billing:</strong> $
                  {client.monthlyFee}/mo · Next renewal {client.nextBillingDate}
                </p>
                <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-200/70">
                  <div>
                    <p className="text-slate-800 font-semibold">
                      Client Portal Access ({client.email})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {client.onboarded === false
                        ? "Blocked — client cannot sign in until you onboard them."
                        : "Onboarded — client can sign in at /client/login."}
                    </p>
                  </div>
                  {client.onboarded === false ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (isAtClientLimit && billing) {
                          openPricingModal({
                            title: `Client Limit Reached (${billing.activeClientCount}/${billing.maxClients})`,
                            reason: `Your ${billing.planInfo.name} plan allows up to ${billing.maxClients} onboarded clients. Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to approve more clients.`,
                          });
                          return;
                        }
                        setClientOnboarding(client.id, true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 shrink-0"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Approve & Onboard
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setClientOnboarding(client.id, false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 shrink-0"
                    >
                      <ShieldBan className="h-3.5 w-3.5" />
                      Block Access
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: PER-CLIENT PLAN EDITOR */}
          {activeTab === "plan" && (
            <div className="space-y-4">
              {/* Plan Switcher & Personal Isolation Bar */}
              <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="text-xs font-semibold text-slate-600">
                    Assigned Plan for {firstName}
                  </label>
                  {assignedProgram &&
                    (isSharedPlan ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                        Shared template ({clientsOnThisPlan.length} clients)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <Lock className="h-3 w-3" />
                        Personal · Only for {firstName}
                      </span>
                    ))}
                </div>

                {programs.length > 0 ? (
                  <select
                    value={client.programId}
                    onChange={(e) => assignClientProgram(client.id, e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="">Select a plan...</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.niche})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-slate-500">
                    No plans created yet — click <strong>New Custom Plan</strong> below to create one just for {firstName}.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {assignedProgram && isSharedPlan && (
                    <button
                      type="button"
                      onClick={handleMakePersonalCopy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
                    >
                      {!isPremium ? (
                        <Lock className="h-3 w-3 text-amber-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Make Personal Copy for {firstName}
                      {!isPremium && (
                        <span className="rounded bg-amber-400/20 px-1 py-0.5 text-[9px] font-bold text-amber-200">
                          PRO
                        </span>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPremium && programs.length >= 1) {
                        openPricingModal({
                          title: "Unlimited Custom Plans is a Premium Feature",
                          reason:
                            "Freemium includes 1 basic plan. Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to create individual custom plans per client.",
                          feature: "Unlimited Custom Plans",
                        });
                        return;
                      }
                      setCreatingBlankPlan((v) => !v);
                      setBlankPlanTitle(`${firstName}'s Custom Plan`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    {!isPremium && programs.length >= 1 ? (
                      <Lock className="h-3 w-3 text-amber-600" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    New Custom Plan
                    {!isPremium && programs.length >= 1 && (
                      <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-800">
                        PRO
                      </span>
                    )}
                  </button>
                </div>

                {isSharedPlan && (
                  <p className="text-[11px] text-slate-500">
                    {isPremium ? (
                      <>
                        Tip: Editing any step below automatically saves a private copy just for{" "}
                        <strong>{firstName}</strong> so other clients aren&apos;t affected.
                      </>
                    ) : (
                      <>
                        Freemium includes 1 shared plan. Upgrade to{" "}
                        <strong className="text-indigo-600">Pro (₹250/mo)</strong> to create separate personal plans per client.
                      </>
                    )}
                  </p>
                )}

                {creatingBlankPlan && (
                  <form
                    onSubmit={handleCreatePersonalPlan}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      required
                      value={blankPlanTitle}
                      onChange={(e) => setBlankPlanTitle(e.target.value)}
                      placeholder="New plan title..."
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      Create
                    </button>
                  </form>
                )}
              </div>

              {planNotice && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  {planNotice}
                </div>
              )}

              {/* Days & Editable Steps */}
              {assignedProgram?.days.map((day) => (
                <div
                  key={day.id}
                  className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                    <p className="text-xs font-bold text-slate-900">
                      {day.dayLabel}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setAddingStepDayId((curr) =>
                          curr === day.id ? null : day.id
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Plus className="h-3 w-3" />
                      Add Step
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 px-4">
                    {day.tasks.length === 0 && (
                      <p className="py-4 text-xs text-slate-400 text-center">
                        No steps yet — click <strong>+ Add Step</strong> above.
                      </p>
                    )}

                    {day.tasks.map((task) => {
                      const isEditing =
                        editingTask?.task.id === task.id &&
                        editingTask?.dayId === day.id;

                      if (isEditing) {
                        return (
                          <form
                            key={task.id}
                            onSubmit={handleSaveTaskEdit}
                            className="py-3.5 space-y-2.5"
                          >
                            <input
                              required
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="Step / Exercise name"
                              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium focus:border-slate-900 focus:outline-none"
                            />
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                type="number"
                                min={1}
                                value={editSets}
                                onChange={(e) => setEditSets(e.target.value)}
                                placeholder="Sets"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                value={editReps}
                                onChange={(e) => setEditReps(e.target.value)}
                                placeholder="Reps / Duration"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                              />
                              <input
                                type="number"
                                min={0}
                                value={editRest}
                                onChange={(e) => setEditRest(e.target.value)}
                                placeholder="Rest (s)"
                                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <input
                              value={editVideo}
                              onChange={(e) => setEditVideo(e.target.value)}
                              placeholder="YouTube / Loom video link (optional)"
                              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                            />
                            <input
                              value={editCue}
                              onChange={(e) => setEditCue(e.target.value)}
                              placeholder="Coaching cue or note"
                              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingTask(null)}
                                className="rounded-lg px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Save for {firstName}
                              </button>
                            </div>
                          </form>
                        );
                      }

                      return (
                        <div
                          key={task.id}
                          className="py-3 flex items-start justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900">
                              {task.name}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {task.sets} × {task.repsOrDuration}
                              {task.cue ? ` · ${task.cue}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {task.videoUrl && (
                              <a
                                href={task.videoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                title="Watch video"
                              >
                                <Play className="h-3.5 w-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditTask(day.id, task)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              title="Edit step"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(day.id, task.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              title="Remove step"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Inline Add Step Form */}
                    {addingStepDayId === day.id && (
                      <form
                        onSubmit={(e) => handleAddStep(e, day.id)}
                        className="py-3.5 space-y-2.5 bg-slate-50/50 -mx-4 px-4"
                      >
                        <input
                          required
                          value={newStepName}
                          onChange={(e) => setNewStepName(e.target.value)}
                          placeholder="New step or exercise name..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            min={1}
                            value={newStepSets}
                            onChange={(e) => setNewStepSets(e.target.value)}
                            placeholder="Sets"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <input
                            value={newStepReps}
                            onChange={(e) => setNewStepReps(e.target.value)}
                            placeholder="Reps / Duration"
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <input
                          value={newStepVideo}
                          onChange={(e) => setNewStepVideo(e.target.value)}
                          placeholder="YouTube / Loom URL (optional)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                        />
                        <input
                          value={newStepCue}
                          onChange={(e) => setNewStepCue(e.target.value)}
                          placeholder="Short instruction / cue"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setAddingStepDayId(null)}
                            className="rounded-lg px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-200/60"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                          >
                            Add to {firstName}&apos;s Plan
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              ))}

              {/* Add Day / Section */}
              {assignedProgram && (
                addingDay ? (
                  <form
                    onSubmit={handleAddDay}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <input
                      required
                      value={newDayLabel}
                      onChange={(e) => setNewDayLabel(e.target.value)}
                      placeholder="e.g. Day 2 — Lower Body"
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Add Day
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingDay(false)}
                      className="rounded-lg px-2 py-1.5 text-xs text-slate-500"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAddingDay(true)}
                    className="w-full rounded-xl border border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-600 hover:border-slate-900 hover:text-slate-900 transition"
                  >
                    + Add Day / Module to {firstName}&apos;s Plan
                  </button>
                )
              )}
            </div>
          )}

          {/* TAB 2.5: DAILY FOOD & CALORIES (PREMIUM FEATURE FOR COACHES) */}
          {activeTab === "food" &&
            (isPremium ? (
              <DailyNutritionPanel
                mode="coach"
                clientId={client.id}
                clientName={client.name}
              />
            ) : (
              <div className="rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50/60 to-white p-7 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
                  <Crown className="h-6 w-6" />
                </div>
                <div className="space-y-1.5 max-w-sm mx-auto">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    <Lock className="h-3 w-3" />
                    Premium Feature
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Daily Food &amp; Calories Coaching
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Review {firstName}&apos;s daily meals, set custom calorie &amp; macro
                    targets, and alter or add coach-recommended meals in real time.
                    Available exclusively on <strong>Pro (₹250/mo)</strong> and{" "}
                    <strong>Scale (₹500/mo)</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openPricingModal({
                      title: "Daily Food & Calories is a Premium Feature",
                      reason:
                        "Review client food logs, set daily calorie/macro goals, and edit meals directly. Included with Pro (₹250/mo for 20 clients) and Scale (₹500/mo for 100 clients).",
                      feature: "Daily Food & Calories",
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition"
                >
                  <Crown className="h-4 w-4" />
                  Upgrade to Pro (₹250/mo)
                </button>
              </div>
            ))}

          {/* TAB 3: DIRECT MESSAGES */}
          {activeTab === "chat" && (
            <div className="flex flex-col h-full min-h-[420px]">
              <div className="flex-1 space-y-3 overflow-y-auto pb-4">
                {thread.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-400">
                    No messages yet. Say hello to {firstName}!
                  </p>
                ) : (
                  thread.map((msg) => {
                    if (msg.sender === "system") {
                      return (
                        <p
                          key={msg.id}
                          className="text-center text-[11px] text-slate-400 py-1"
                        >
                          {msg.text}
                        </p>
                      );
                    }
                    const isCoach = msg.sender === "coach";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isCoach ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm break-words ${
                            isCoach
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-800"
                          }`}
                        >
                          {msg.text && <p className="break-words">{msg.text}</p>}
                          <AttachmentPreview
                            label={msg.attachmentLabel}
                            url={msg.attachmentUrl}
                            darkBubble={isCoach}
                          />
                        </div>
                        <span className="mt-1 text-[10px] text-slate-400">
                          {isCoach ? "You" : firstName} · {msg.timestamp}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
              <form
                onSubmit={handleChatSend}
                className="pt-3 border-t border-slate-100 space-y-2"
              >
                {uploadingCoachFile && (
                  <p className="text-xs text-slate-500">Uploading attachment...</p>
                )}
                {coachAttachment && (
                  <div className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-1.5 text-xs text-slate-700">
                    <span className="flex items-center gap-1.5 truncate">
                      <Paperclip className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{coachAttachment.label}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setCoachAttachment(null)}
                      className="text-slate-400 hover:text-slate-800 ml-2 shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {isPremium ? (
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
                          handleCoachFileUpload(e.target.files?.[0] ?? null);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openPricingModal({
                          title: "Media & File Attachments is a Premium Feature",
                          reason:
                            "Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to send photos, videos, and PDF attachments in chat.",
                          feature: "Media & File Attachments",
                        })
                      }
                      className="relative rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-amber-700 hover:bg-amber-100 shrink-0"
                      title="Upgrade to Pro to attach photos, videos, or files"
                    >
                      <Paperclip className="h-4 w-4" />
                      <Lock className="h-2.5 w-2.5 absolute -top-1 -right-1 rounded-full bg-white text-amber-700" />
                    </button>
                  )}
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={`Message ${firstName}...`}
                    className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={uploadingCoachFile}
                    className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
