"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Send,
  ShieldCheck,
  Clock,
  Paperclip,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";
import { NICHE_PACKS } from "@/data/mockData";
import { StatusBadge } from "@/components/StatusBadge";
import { AttachmentPreview } from "@/components/AttachmentPreview";
import { RoleGuard } from "@/components/RoleGuard";

function ChatViewInner() {
  const searchParams = useSearchParams();
  const initialClientParam = searchParams.get("client");

  const {
    activeNiche,
    clients,
    messages,
    officeHours,
    setOfficeHours,
    sendChatMessage,
    programs,
  } = useCoachStore();
  const nicheInfo = NICHE_PACKS[activeNiche];
  const nicheClients = clients.filter((c) => c.niche === activeNiche);

  const [selectedClientId, setSelectedClientId] = useState<string>(
    initialClientParam && nicheClients.some((c) => c.id === initialClientParam)
      ? initialClientParam
      : nicheClients[0]?.id ?? ""
  );
  const activeClient =
    nicheClients.find((c) => c.id === selectedClientId) ?? nicheClients[0];

  const [draft, setDraft] = useState("");
  const [showHoursEditor, setShowHoursEditor] = useState(false);

  const thread = messages.filter((m) => m.clientId === activeClient?.id);
  const clientProgram = programs.find((p) => p.id === activeClient?.programId);
  const latestMetric =
    activeClient?.metricsHistory[activeClient.metricsHistory.length - 1];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClient || !draft.trim()) return;
    sendChatMessage(activeClient.id, "coach", draft);
    setDraft("");
  };

  return (
    <div className="space-y-5">
      {/* Top Bar with Office Hours Boundary Control */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bounded In-App Chat
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pull clients off personal WhatsApp/IG DMs with built-in office hours & live profile context.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() =>
              setOfficeHours((prev) => ({ ...prev, enabled: !prev.enabled }))
            }
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              officeHours.enabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Office Hours: {officeHours.enabled ? "ON" : "OFF"}
          </button>
          <button
            onClick={() => setShowHoursEditor((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            Configure
          </button>
        </div>
      </div>

      {/* Collapsible Office Hours Settings */}
      {showHoursEditor && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-indigo-900">
              Boundary Protection & Auto-Responder
            </p>
            <span className="text-[11px] text-indigo-700 font-medium">
              Replies automatically when clients message outside these hours
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              value={officeHours.days}
              onChange={(e) =>
                setOfficeHours((p) => ({ ...p, days: e.target.value }))
              }
              className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-medium"
              placeholder="Mon – Fri"
            />
            <input
              type="time"
              value={officeHours.startTime}
              onChange={(e) =>
                setOfficeHours((p) => ({ ...p, startTime: e.target.value }))
              }
              className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-medium"
            />
            <input
              type="time"
              value={officeHours.endTime}
              onChange={(e) =>
                setOfficeHours((p) => ({ ...p, endTime: e.target.value }))
              }
              className="rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-medium"
            />
          </div>
          <input
            value={officeHours.autoReplyMessage}
            onChange={(e) =>
              setOfficeHours((p) => ({ ...p, autoReplyMessage: e.target.value }))
            }
            className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-700"
          />
        </div>
      )}

      {/* 3-Column Chat Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden min-h-[580px]">
        {/* Left: Client Threads */}
        <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
          <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Conversations ({nicheClients.length})
          </div>
          <div className="divide-y divide-slate-100 overflow-y-auto max-h-64 lg:max-h-[540px]">
            {nicheClients.map((c) => {
              const lastMsg = messages
                .filter((m) => m.clientId === c.id)
                .slice(-1)[0];
              const isSelected = activeClient?.id === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedClientId(c.id)}
                  className={`w-full text-left p-3.5 transition flex items-start gap-3 ${
                    isSelected
                      ? "bg-indigo-50/70 border-l-4 border-l-indigo-600"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="relative shrink-0">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-xs font-bold text-white ${c.avatarColor}`}
                    >
                      {c.avatarInitials}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                        c.status === "on_track"
                          ? "bg-emerald-500"
                          : c.status === "slipping"
                            ? "bg-amber-500"
                            : "bg-rose-500"
                      }`}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {c.name}
                      </p>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {lastMsg?.timestamp ?? ""}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {lastMsg?.text ?? "No messages yet"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center: Message Stream */}
        <div className="lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200">
          {activeClient ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <p className="text-sm font-bold text-slate-900">
                    {activeClient.name}
                  </p>
                  <StatusBadge status={activeClient.status} />
                </div>
                {officeHours.enabled && (
                  <span className="text-[11px] font-medium text-slate-500">
                    {officeHours.days} · {officeHours.startTime}–{officeHours.endTime}
                  </span>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3.5 bg-slate-50/30 max-h-[420px]">
                {thread.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Start a bounded coaching conversation with {activeClient.name}.
                  </div>
                ) : (
                  thread.map((msg) => {
                    if (msg.sender === "system") {
                      return (
                        <div key={msg.id} className="flex justify-center">
                          <div className="max-w-md rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-center text-[11px] text-slate-500 shadow-2xs">
                            <span className="font-semibold text-indigo-600">
                              System:
                            </span>{" "}
                            {msg.text}
                          </div>
                        </div>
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
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                            isCoach
                              ? "bg-indigo-600 text-white rounded-br-sm"
                              : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-2xs"
                          }`}
                        >
                          {msg.text && <p>{msg.text}</p>}
                          <AttachmentPreview
                            label={msg.attachmentLabel}
                            url={msg.attachmentUrl}
                            darkBubble={isCoach}
                          />
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-slate-400">
                          {isCoach ? "You" : activeClient.name.split(" ")[0]} ·{" "}
                          {msg.timestamp}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="border-t border-slate-200 bg-white p-3.5 flex items-center gap-2.5"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Reply to ${activeClient.name.split(" ")[0]}...`}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 transition"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </form>
            </>
          ) : null}
        </div>

        {/* Right: Live Client Context Card (No more switching back to Excel!) */}
        <div className="lg:col-span-3 bg-slate-50/50 p-4 space-y-4">
          {activeClient && (
            <>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                <Sparkles className="h-3.5 w-3.5" />
                Live Client Context
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">
                    {nicheInfo.primaryMetricName}
                  </span>
                  <span className="font-bold text-slate-900">
                    {latestMetric?.primary ?? "—"} {nicheInfo.primaryMetricUnit}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Adherence</span>
                  <span className="font-bold text-emerald-600">
                    {activeClient.adherenceScore}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Billing</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />$
                    {activeClient.monthlyFee}/mo
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1.5">
                <p className="font-bold text-slate-800">
                  Active {nicheInfo.programLabel}
                </p>
                <p className="text-slate-500 leading-snug">
                  {clientProgram?.title ?? "Custom Plan"}
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs space-y-1">
                <p className="flex items-center gap-1 font-bold text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Watchouts / Constraints
                </p>
                <p className="text-slate-700 leading-snug">
                  {activeClient.injuriesOrConstraints}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs space-y-1">
                <p className="font-bold text-slate-800">Private Coach Notes</p>
                <p className="text-slate-500 leading-snug">{activeClient.notes}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <RoleGuard allow="coach">
      <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading chat...</div>}>
        <ChatViewInner />
      </Suspense>
    </RoleGuard>
  );
}
