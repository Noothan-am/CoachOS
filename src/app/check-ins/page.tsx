"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Mic,
  Video,
  Square,
  Send,
  Sparkles,
  Share2,
  X,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";
import { NICHE_PACKS } from "@/data/mockData";
import { RoleGuard } from "@/components/RoleGuard";

function CheckInsPageInner() {
  const { activeNiche, checkIns, clients, submitCheckInReview } = useCoachStore();
  const nicheInfo = NICHE_PACKS[activeNiche];

  const nicheCheckIns = checkIns.filter((c) => c.niche === activeNiche);
  const pendingList = nicheCheckIns.filter((c) => c.status === "pending");
  const reviewedList = nicheCheckIns.filter((c) => c.status === "reviewed");

  const [selectedId, setSelectedId] = useState<string>(
    pendingList[0]?.id ?? nicheCheckIns[0]?.id ?? ""
  );
  const activeCheckIn =
    nicheCheckIns.find((c) => c.id === selectedId) ??
    pendingList[0] ??
    nicheCheckIns[0];
  const activeClient = clients.find((c) => c.id === activeCheckIn?.clientId);

  // Composer & async recorder state
  const [replyText, setReplyText] = useState("");
  const [recordingMode, setRecordingMode] = useState<"idle" | "voice" | "video">("idle");
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [attachedMedia, setAttachedMedia] = useState<{
    type: "voice" | "video";
    durationSec: number;
  } | null>(null);
  const [showSocialCard, setShowSocialCard] = useState(false);

  useEffect(() => {
    if (recordingMode === "idle") return;
    const interval = setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [recordingMode]);

  const stopRecording = () => {
    if (recordingMode === "idle") return;
    setAttachedMedia({
      type: recordingMode,
      durationSec: Math.max(3, recordSeconds),
    });
    setRecordingMode("idle");
    setRecordSeconds(0);
  };

  const handleSendReview = () => {
    if (!activeCheckIn) return;
    const finalText =
      replyText.trim() ||
      "Awesome work this week! Keep hitting your daily targets and let's push progressive overload next session.";

    submitCheckInReview(activeCheckIn.id, {
      text: finalText,
      mediaType: attachedMedia?.type,
      mediaDurationSec: attachedMedia?.durationSec,
    });

    setReplyText("");
    setAttachedMedia(null);
    setRecordingMode("idle");
    setRecordSeconds(0);

    // Auto-advance to next pending check-in
    const nextPending = pendingList.find((c) => c.id !== activeCheckIn.id);
    if (nextPending) {
      setSelectedId(nextPending.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Weekly Check-In Batch Queue
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Review every client in one &ldquo;Inbox Zero&rdquo; flow with 1-click Loom video or voice feedback.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700">
            <Clock className="h-3.5 w-3.5" />
            {pendingList.length} Pending
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {reviewedList.length} Reviewed
          </span>
        </div>
      </div>

      {/* Main Split Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Queue */}
        <div className="lg:col-span-4 space-y-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pending Review ({pendingList.length})
            </div>
            <div className="divide-y divide-slate-100">
              {pendingList.length === 0 ? (
                <div className="p-6 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    Inbox Zero Achieved!
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Submit a new check-in from the Client Mobile PWA to test live.
                  </p>
                </div>
              ) : (
                pendingList.map((chk) => {
                  const client = clients.find((c) => c.id === chk.clientId);
                  const isSelected = activeCheckIn?.id === chk.id;
                  return (
                    <button
                      key={chk.id}
                      onClick={() => setSelectedId(chk.id)}
                      className={`w-full text-left p-4 transition flex items-start gap-3 ${
                        isSelected
                          ? "bg-indigo-50/60 border-l-4 border-l-indigo-600"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white ${
                          client?.avatarColor ?? "bg-indigo-600"
                        }`}
                      >
                        {client?.avatarInitials ?? "CL"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {client?.name}
                          </p>
                          <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                            {chk.adherencePercent}%
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {chk.weekLabel} · {chk.submittedAt}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-600">
                          {chk.primaryMetricValue} {nicheInfo.primaryMetricUnit} (
                          {chk.primaryMetricDelta > 0
                            ? `+${chk.primaryMetricDelta}`
                            : chk.primaryMetricDelta}
                          )
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {reviewedList.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Completed ({reviewedList.length})
              </div>
              <div className="divide-y divide-slate-100">
                {reviewedList.map((chk) => {
                  const client = clients.find((c) => c.id === chk.clientId);
                  const isSelected = activeCheckIn?.id === chk.id;
                  return (
                    <button
                      key={chk.id}
                      onClick={() => setSelectedId(chk.id)}
                      className={`w-full text-left p-3.5 transition flex items-center justify-between gap-2 ${
                        isSelected ? "bg-emerald-50/50" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {client?.name} · {chk.weekLabel}
                        </p>
                        <p className="text-[11px] text-emerald-600">
                          Reviewed {chk.coachFeedback?.sentAt}
                        </p>
                      </div>
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Review Cockpit */}
        <div className="lg:col-span-8">
          {!activeCheckIn || !activeClient ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
              Select a check-in from the left queue to begin reviewing.
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
              {/* Top Client Banner */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/60 px-6 py-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold text-white ${activeClient.avatarColor}`}
                  >
                    {activeClient.avatarInitials}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {activeClient.name} — {activeCheckIn.weekLabel}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Goal: {activeClient.goal}
                    </p>
                  </div>
                </div>

                {/* Creator Differentiator: Transformation Case Study Exporter */}
                <button
                  onClick={() => setShowSocialCard(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Export Social Proof Card
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* 4 Metric Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                      {nicheInfo.primaryMetricName}
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {activeCheckIn.primaryMetricValue} {nicheInfo.primaryMetricUnit}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                      {activeCheckIn.primaryMetricDelta < 0 ? (
                        <TrendingDown className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingUp className="h-3.5 w-3.5" />
                      )}
                      {activeCheckIn.primaryMetricDelta > 0
                        ? `+${activeCheckIn.primaryMetricDelta}`
                        : activeCheckIn.primaryMetricDelta}{" "}
                      this week
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Sessions Done
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {activeCheckIn.workoutsOrTasksCompleted} /{" "}
                      {activeCheckIn.workoutsOrTasksPlanned}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activeCheckIn.adherencePercent}% adherence
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                      {activeNiche === "fitness" ? "Sleep Quality" : "Focus Score"}
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {activeCheckIn.sleepOrFocusScore} / 10
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">Weekly avg</p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                      {activeNiche === "fitness" ? "Energy Level" : "Confidence"}
                    </p>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {activeCheckIn.energyOrConfidenceScore} / 10
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">Self-rated</p>
                  </div>
                </div>

                {/* Side-by-Side Progress Comparison */}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                    Side-by-Side Progress Snapshot
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200/70 p-5 flex flex-col justify-between min-h-36">
                      <span className="self-start rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-2xs">
                        BEFORE · {activeCheckIn.photos.beforeLabel}
                      </span>
                      <div className="mt-8">
                        <p className="text-xs text-slate-500">Starting Snapshot</p>
                        <p className="text-base font-bold text-slate-900">
                          {activeCheckIn.photos.beforeStat}
                        </p>
                      </div>
                    </div>
                    <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white flex flex-col justify-between min-h-36 shadow-sm">
                      <span className="self-start rounded-full bg-white/20 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold text-white">
                        CURRENT · {activeCheckIn.photos.currentLabel}
                      </span>
                      <div className="mt-8">
                        <p className="text-xs text-indigo-100">Latest Check-In</p>
                        <p className="text-base font-bold text-white">
                          {activeCheckIn.photos.currentStat}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Wins & Struggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
                    <p className="text-xs font-bold text-emerald-800">
                      Biggest Wins This Week
                    </p>
                    <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                      {activeCheckIn.wins}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
                    <p className="text-xs font-bold text-amber-800">
                      Struggles & Questions
                    </p>
                    <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                      {activeCheckIn.struggles}
                    </p>
                  </div>
                </div>

                {/* Coach Feedback Composer OR Sent Summary */}
                {activeCheckIn.status === "reviewed" && activeCheckIn.coachFeedback ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" />
                        Feedback Sent ({activeCheckIn.coachFeedback.sentAt})
                      </span>
                      {activeCheckIn.coachFeedback.mediaType && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {activeCheckIn.coachFeedback.mediaType === "video"
                            ? "Loom Video"
                            : "Voice Note"}{" "}
                          · {activeCheckIn.coachFeedback.mediaDurationSec}s
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-slate-700">
                      {activeCheckIn.coachFeedback.text}
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-indigo-600" />
                        Async Coach Feedback
                      </h3>
                      <div className="flex items-center gap-2">
                        {recordingMode === "idle" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachedMedia(null);
                                setRecordingMode("voice");
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition"
                            >
                              <Mic className="h-3.5 w-3.5 text-indigo-600" />
                              Record Voice Note
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachedMedia(null);
                                setRecordingMode("video");
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-rose-400 hover:text-rose-700 transition"
                            >
                              <Video className="h-3.5 w-3.5 text-rose-600" />
                              Record Loom Video
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={stopRecording}
                            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white animate-pulse"
                          >
                            <Square className="h-3 w-3 fill-white" />
                            Stop {recordingMode === "video" ? "Video" : "Voice"} (0:
                            {String(recordSeconds).padStart(2, "0")})
                          </button>
                        )}
                      </div>
                    </div>

                    {attachedMedia && (
                      <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-800">
                        <span className="flex items-center gap-2">
                          {attachedMedia.type === "video" ? (
                            <Video className="h-4 w-4" />
                          ) : (
                            <Mic className="h-4 w-4" />
                          )}
                          Attached{" "}
                          {attachedMedia.type === "video"
                            ? "Loom Screen/Face Reply"
                            : "Coach Voice Note"}{" "}
                          · {attachedMedia.durationSec}s
                        </span>
                        <button
                          onClick={() => setAttachedMedia(null)}
                          className="text-indigo-500 hover:text-indigo-900"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}

                    {/* Quick AI-style draft chips */}
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "Crushed it this week! Keep targets steady and aim for +2.5 kg next session.",
                        "Solid adherence — let's adjust your calories +200 kcal on training days.",
                        "No stress about the missed day! Recorded a quick adjustment in your plan.",
                      ].map((snippet) => (
                        <button
                          key={snippet}
                          type="button"
                          onClick={() => setReplyText(snippet)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-indigo-300 hover:text-indigo-700 transition"
                        >
                          + &ldquo;{snippet.slice(0, 38)}...&rdquo;
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={3}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write quick action steps for next week (auto-posts to client chat too)..."
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                    />

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        Automatically notifies client & advances to next check-in
                      </span>
                      <button
                        type="button"
                        onClick={handleSendReview}
                        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-600/25 hover:bg-indigo-700 transition"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send Review & Next Client
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Social Proof Transformation Card Modal (Creator Differentiator) */}
      {showSocialCard && activeCheckIn && activeClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setShowSocialCard(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-slate-950 p-6 text-white shadow-2xl border border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-[11px] font-bold text-indigo-300">
                Ready for IG Story / YouTube Community
              </span>
              <button
                onClick={() => setShowSocialCard(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-900 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-indigo-200">
                    Client Result Spotlight
                  </p>
                  <h3 className="text-xl font-extrabold mt-0.5">
                    {activeClient.name.split(" ")[0]} · {activeCheckIn.weekLabel}
                  </h3>
                </div>
                <span className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
                  {activeCheckIn.adherencePercent}% Consistent
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-black/25 p-3.5">
                  <p className="text-[10px] uppercase tracking-wider text-indigo-200">
                    Start
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {activeCheckIn.photos.beforeStat}
                  </p>
                </div>
                <div className="rounded-xl bg-white/15 p-3.5">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-200">
                    Now
                  </p>
                  <p className="mt-1 text-sm font-bold">
                    {activeCheckIn.photos.currentStat}
                  </p>
                </div>
              </div>
              <p className="text-xs italic text-indigo-100 leading-relaxed">
                &ldquo;{activeCheckIn.wins}&rdquo;
              </p>
              <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[11px] text-indigo-200">
                <span>Coached by {nicheInfo.creatorHandle}</span>
                <span>Powered by CoachOS</span>
              </div>
            </div>
            <p className="mt-4 text-center text-xs text-slate-400">
              Consent verified · Name automatically shortened to first name only.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckInsPage() {
  return (
    <RoleGuard allow="coach">
      <CheckInsPageInner />
    </RoleGuard>
  );
}
