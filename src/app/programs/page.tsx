"use client";

import React, { useState } from "react";
import { Play, RefreshCw, Plus, Trash2, X, Pencil, Check, Crown } from "lucide-react";
import { useCoachStore } from "@/context/CoachStore";
import { NICHE_PACKS } from "@/data/mockData";
import { NicheId, ProgramTask } from "@/types/coach";
import { RoleGuard } from "@/components/RoleGuard";

function PlansPageInner() {
  const {
    clients,
    programs,
    billing,
    openPricingModal,
    createProgram,
    addProgramDay,
    addProgramTask,
    updateProgramTask,
    swapProgramTask,
    removeProgramTask,
  } = useCoachStore();

  const isFreePlanAtProgramLimit =
    billing !== null && !billing.premiumUnlocked && programs.length >= 1;

  const handleOpenNewPlan = () => {
    if (isFreePlanAtProgramLimit) {
      openPricingModal({
        title: "Unlimited Plans is a Premium Feature",
        reason:
          "Freemium includes 1 basic coaching plan. Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to create unlimited custom plans and per-client templates.",
        feature: "Unlimited Custom Plans",
      });
      return;
    }
    setShowNewPlan(true);
  };

  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    programs[0]?.id ?? ""
  );
  const activeProgram =
    programs.find((p) => p.id === selectedProgramId) ?? programs[0];

  const [selectedDayId, setSelectedDayId] = useState<string>(
    activeProgram?.days[0]?.id ?? ""
  );
  const activeDay =
    activeProgram?.days.find((d) => d.id === selectedDayId) ??
    activeProgram?.days[0];

  const [swapTarget, setSwapTarget] = useState<ProgramTask | null>(null);
  const [showAddTask, setShowAddTask] = useState(false);
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [addingDay, setAddingDay] = useState(false);
  const [newDayLabel, setNewDayLabel] = useState("");

  // New Plan modal fields
  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanNiche, setNewPlanNiche] = useState<NicheId>("fitness");
  const [newPlanWeeks, setNewPlanWeeks] = useState("8");
  const [newPlanClientId, setNewPlanClientId] = useState("");

  // Add Task fields
  const [taskName, setTaskName] = useState("");
  const [taskSets, setTaskSets] = useState("3");
  const [taskTarget, setTaskTarget] = useState("10–12 reps");
  const [taskVideo, setTaskVideo] = useState("");
  const [taskCue, setTaskCue] = useState("");

  // Inline Edit Task fields
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSets, setEditSets] = useState("3");
  const [editReps, setEditReps] = useState("");
  const [editVideo, setEditVideo] = useState("");
  const [editCue, setEditCue] = useState("");

  const swapLibrary = activeProgram
    ? NICHE_PACKS[activeProgram.niche]?.swapLibrary ?? []
    : [];

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanTitle.trim()) return;
    const newId = await createProgram({
      title: newPlanTitle.trim(),
      niche: newPlanNiche,
      durationWeeks: Number(newPlanWeeks) || 8,
      clientId: newPlanClientId || undefined,
    });
    if (newId) setSelectedProgramId(newId);
    setNewPlanTitle("");
    setNewPlanClientId("");
    setShowNewPlan(false);
  };

  const handleAddDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProgram || !newDayLabel.trim()) return;
    await addProgramDay(activeProgram.id, newDayLabel.trim());
    setNewDayLabel("");
    setAddingDay(false);
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProgram || !activeDay || !taskName.trim()) return;
    await addProgramTask(activeProgram.id, activeDay.id, {
      name: taskName.trim(),
      category: "Core",
      sets: Number(taskSets) || 3,
      repsOrDuration: taskTarget.trim() || "10 reps",
      restSeconds: 60,
      videoUrl: taskVideo.trim(),
      cue: taskCue.trim() || "Log your progress when done.",
    });
    setTaskName("");
    setTaskVideo("");
    setTaskCue("");
    setShowAddTask(false);
  };

  const startEdit = (t: ProgramTask) => {
    setEditingTaskId(t.id);
    setEditName(t.name);
    setEditSets(String(t.sets));
    setEditReps(t.repsOrDuration);
    setEditVideo(t.videoUrl);
    setEditCue(t.cue);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProgram || !activeDay || !editingTaskId || !editName.trim()) return;
    await updateProgramTask(activeProgram.id, activeDay.id, editingTaskId, {
      name: editName.trim(),
      sets: Number(editSets) || 1,
      repsOrDuration: editReps.trim() || "10 reps",
      videoUrl: editVideo.trim(),
      cue: editCue.trim(),
    });
    setEditingTaskId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Plans & Templates
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create reusable templates or individual client plans. You can also customize any client&apos;s plan directly from the Clients tab.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleOpenNewPlan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
          >
            {isFreePlanAtProgramLimit ? (
              <Crown className="h-4 w-4 text-amber-300" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            New Plan
            {isFreePlanAtProgramLimit && (
              <span className="ml-0.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                PRO
              </span>
            )}
          </button>
          {activeProgram && (
            <button
              onClick={() => setShowAddTask(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition"
            >
              <Plus className="h-4 w-4" />
              Add Step
            </button>
          )}
        </div>
      </div>

      {!activeProgram ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <p className="text-base font-bold text-slate-900">No plans created yet</p>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            Create your first workout, study, or coaching plan and assign it to any client.
          </p>
          <button
            onClick={handleOpenNewPlan}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Create First Plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left: Plan List */}
        <div className="md:col-span-4 space-y-2">
          {programs.map((prog) => {
            const selected = prog.id === activeProgram.id;
            const assigned = clients.filter((c) => c.programId === prog.id);
            const assignedLabel =
              assigned.length === 0
                ? "Template"
                : assigned.length === 1
                  ? `Only: ${assigned[0].name}`
                  : `${assigned.length} clients`;

            return (
              <button
                key={prog.id}
                onClick={() => {
                  setSelectedProgramId(prog.id);
                  setSelectedDayId(prog.days[0]?.id ?? "");
                  setEditingTaskId(null);
                }}
                className={`w-full text-left rounded-2xl border p-4 transition ${
                  selected
                    ? "border-slate-900 bg-white shadow-xs"
                    : "border-slate-200/80 bg-white/60 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    {prog.niche} · {prog.durationWeeks}w
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      assigned.length === 1
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {assignedLabel}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {prog.title}
                </p>
              </button>
            );
          })}
        </div>

        {/* Right: Steps inside Selected Plan */}
        <div className="md:col-span-8 rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              {activeProgram.days.map((day) => (
                <button
                  key={day.id}
                  onClick={() => {
                    setSelectedDayId(day.id);
                    setEditingTaskId(null);
                  }}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    day.id === activeDay?.id
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {day.dayLabel}
                </button>
              ))}
            </div>
            <button
              onClick={() => setAddingDay((v) => !v)}
              className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              + Day
            </button>
          </div>

          {addingDay && (
            <form
              onSubmit={handleAddDay}
              className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3"
            >
              <input
                required
                value={newDayLabel}
                onChange={(e) => setNewDayLabel(e.target.value)}
                placeholder="e.g. Day 3 — Conditioning"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                Save Day
              </button>
            </form>
          )}

          {activeDay && (
            <div className="divide-y divide-slate-100">
              {activeDay.tasks.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  No steps yet in this day. Click <strong>+ Add Step</strong> above.
                </div>
              )}

              {activeDay.tasks.map((task, idx) =>
                editingTaskId === task.id ? (
                  <form
                    key={task.id}
                    onSubmit={handleSaveEdit}
                    className="p-5 space-y-2.5 bg-slate-50/50"
                  >
                    <input
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        value={editSets}
                        onChange={(e) => setEditSets(e.target.value)}
                        placeholder="Sets"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                      />
                      <input
                        value={editReps}
                        onChange={(e) => setEditReps(e.target.value)}
                        placeholder="Reps / Duration"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                    <input
                      value={editVideo}
                      onChange={(e) => setEditVideo(e.target.value)}
                      placeholder="Video URL (optional)"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      value={editCue}
                      onChange={(e) => setEditCue(e.target.value)}
                      placeholder="Coaching cue"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingTaskId(null)}
                        className="rounded-lg px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200/60"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save
                      </button>
                    </div>
                  </form>
                ) : (
                  <div
                    key={task.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 text-xs font-semibold text-slate-400 w-5">
                        {idx + 1}.
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {task.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {task.sets} × {task.repsOrDuration}
                          {task.cue ? ` · ${task.cue}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                      {task.videoUrl && (
                        <a
                          href={task.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Play className="h-3 w-3" />
                          Video
                        </a>
                      )}
                      <button
                        onClick={() => startEdit(task)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        onClick={() => setSwapTarget(task)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Swap
                      </button>
                      <button
                        onClick={() =>
                          removeProgramTask(activeProgram.id, activeDay.id, task.id)
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* New Plan Modal */}
      {showNewPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setShowNewPlan(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Create New Plan</h3>
              <button
                onClick={() => setShowNewPlan(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreatePlan} className="mt-4 space-y-3">
              <input
                required
                value={newPlanTitle}
                onChange={(e) => setNewPlanTitle(e.target.value)}
                placeholder="Plan name (e.g. 4-Day Strength Split)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newPlanNiche}
                  onChange={(e) => setNewPlanNiche(e.target.value as NicheId)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="fitness">Fitness</option>
                  <option value="career">Career / Tech</option>
                  <option value="tutor">Study / Exam</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={newPlanWeeks}
                  onChange={(e) => setNewPlanWeeks(e.target.value)}
                  placeholder="Weeks"
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Assign to a Specific Client (Optional)
                </label>
                <select
                  value={newPlanClientId}
                  onChange={(e) => setNewPlanClientId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Keep as reusable template</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      Assign directly to: {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewPlan(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Create Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Simple Swap Modal */}
      {swapTarget && activeProgram && activeDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setSwapTarget(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Swap &ldquo;{swapTarget.name}&rdquo;
              </h3>
              <button
                onClick={() => setSwapTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {swapLibrary.map((alt) => (
                <button
                  key={alt.name}
                  onClick={() => {
                    swapProgramTask(activeProgram.id, activeDay.id, swapTarget.id, alt);
                    setSwapTarget(null);
                  }}
                  className="w-full text-left rounded-xl border border-slate-200 p-3 hover:border-slate-900 transition"
                >
                  <p className="text-sm font-semibold text-slate-900">{alt.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{alt.cue}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Simple Add Step Modal */}
      {showAddTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs"
            onClick={() => setShowAddTask(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">Add Plan Step</h3>
              <button
                onClick={() => setShowAddTask(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddTask} className="mt-4 space-y-3">
              <input
                required
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                placeholder="Step name (e.g. Goblet Squat or Mock Test #4)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={1}
                  value={taskSets}
                  onChange={(e) => setTaskSets(e.target.value)}
                  placeholder="Sets"
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
                <input
                  value={taskTarget}
                  onChange={(e) => setTaskTarget(e.target.value)}
                  placeholder="Target (e.g. 10–12 reps)"
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>
              <input
                value={taskVideo}
                onChange={(e) => setTaskVideo(e.target.value)}
                placeholder="YouTube or Loom link (optional)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
              <input
                value={taskCue}
                onChange={(e) => setTaskCue(e.target.value)}
                placeholder="Short instruction or note"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddTask(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Add Step
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlansPage() {
  return (
    <RoleGuard allow="coach">
      <PlansPageInner />
    </RoleGuard>
  );
}
