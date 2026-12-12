"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
  Trash2,
  Check,
  Utensils,
  Sparkles,
  SlidersHorizontal,
} from "lucide-react";
import { api, DailyNutritionData, FoodLogEntry, MealType } from "@/lib/api";

const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

const QUICK_PRESETS: {
  label: string;
  mealType: MealType;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}[] = [
  {
    label: "Whey + Banana",
    mealType: "Snack",
    foodName: "1 Scoop Whey Isolate + 1 Banana",
    calories: 230,
    protein: 26,
    carbs: 28,
    fat: 2,
  },
  {
    label: "3 Eggs + 2 Toast",
    mealType: "Breakfast",
    foodName: "3 Whole Eggs + 2 Multigrain Toast",
    calories: 440,
    protein: 25,
    carbs: 34,
    fat: 20,
  },
  {
    label: "Chicken & Rice",
    mealType: "Lunch",
    foodName: "180g Grilled Chicken + 150g Rice + Salad",
    calories: 540,
    protein: 48,
    carbs: 54,
    fat: 11,
  },
  {
    label: "Paneer + 2 Roti",
    mealType: "Dinner",
    foodName: "150g Paneer Bhurji + 2 Phulka Roti",
    calories: 490,
    protein: 30,
    carbs: 42,
    fat: 22,
  },
];

function shiftDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function MacroBar({
  label,
  value,
  target,
  unit,
  accentClass,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  accentClass: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const over = target > 0 && value > target * 1.05;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-slate-600">{label}</span>
        <span className={`font-semibold ${over ? "text-rose-600" : "text-slate-900"}`}>
          {value}
          <span className="font-normal text-slate-400">
            /{target}
            {unit}
          </span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all ${over ? "bg-rose-500" : accentClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function DailyNutritionPanel({
  mode,
  clientId,
  clientToken,
  clientName,
}: {
  mode: "coach" | "client";
  clientId: string;
  clientToken?: string;
  clientName?: string;
}) {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr);
  const [data, setData] = useState<DailyNutritionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  // Target editor (Coach mode)
  const [editingTargets, setEditingTargets] = useState(false);
  const [tCal, setTCal] = useState("2150");
  const [tPro, setTPro] = useState("160");
  const [tCarb, setTCarb] = useState("210");
  const [tFat, setTFat] = useState("65");
  const [tNote, setTNote] = useState("");

  // Add Meal form
  const [showAddMeal, setShowAddMeal] = useState(mode === "client");
  const [mealType, setMealType] = useState<MealType>("Lunch");
  const [foodName, setFoodName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [newMealFeedback, setNewMealFeedback] = useState("");

  // Inline Alter / Edit Meal
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [eType, setEType] = useState<MealType>("Lunch");
  const [eName, setEName] = useState("");
  const [eCal, setECal] = useState("0");
  const [ePro, setEPro] = useState("0");
  const [eCarb, setECarb] = useState("0");
  const [eFat, setEFat] = useState("0");
  const [eFeedback, setEFeedback] = useState("");

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res =
          mode === "client" && clientToken
            ? await api.portalGetNutrition(clientToken, selectedDate)
            : await api.coachGetNutrition(clientId, selectedDate);
        setData(res);
      } catch {
        // ignore transient errors
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [mode, clientId, clientToken, selectedDate]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Live background sync so coach alterations & client food updates appear automatically
  useEffect(() => {
    const id = setInterval(() => loadData(true), 6000);
    return () => clearInterval(id);
  }, [loadData]);

  const openTargetEditor = () => {
    if (!data) return;
    setTCal(String(data.target.caloriesTarget));
    setTPro(String(data.target.proteinTarget));
    setTCarb(String(data.target.carbsTarget));
    setTFat(String(data.target.fatTarget));
    setTNote(data.target.coachNote);
    setEditingTargets((v) => !v);
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = await api.coachUpdateNutritionTarget(
      clientId,
      {
        caloriesTarget: Number(tCal) || 2000,
        proteinTarget: Number(tPro) || 140,
        carbsTarget: Number(tCarb) || 200,
        fatTarget: Number(tFat) || 60,
        coachNote: tNote,
      },
      selectedDate
    );
    setData(updated);
    setEditingTargets(false);
    flash("Updated daily targets & note for client.");
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodName.trim()) return;
    const payload = {
      logDate: selectedDate,
      mealType,
      foodName: foodName.trim(),
      calories: Number(calories) || 0,
      protein: Number(protein) || 0,
      carbs: Number(carbs) || 0,
      fat: Number(fat) || 0,
    };

    const updated =
      mode === "client" && clientToken
        ? await api.portalAddMeal(clientToken, payload)
        : await api.coachAddMeal(clientId, {
            ...payload,
            coachFeedback: newMealFeedback.trim(),
          });

    setData(updated);
    setFoodName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setNewMealFeedback("");
    if (mode === "coach") setShowAddMeal(false);
    flash(
      mode === "client"
        ? "Food logged — synced to your coach!"
        : "Suggested meal added to client's day."
    );
  };

  const handleQuickPreset = async (preset: (typeof QUICK_PRESETS)[number]) => {
    if (mode !== "client" || !clientToken) return;
    const updated = await api.portalAddMeal(clientToken, {
      logDate: selectedDate,
      mealType: preset.mealType,
      foodName: preset.foodName,
      calories: preset.calories,
      protein: preset.protein,
      carbs: preset.carbs,
      fat: preset.fat,
    });
    setData(updated);
    flash(`Logged "${preset.label}"!`);
  };

  const startEditMeal = (m: FoodLogEntry) => {
    setEditingMealId(m.id);
    setEType(m.mealType);
    setEName(m.foodName);
    setECal(String(m.calories));
    setEPro(String(m.protein));
    setECarb(String(m.carbs));
    setEFat(String(m.fat));
    setEFeedback(m.coachFeedback);
  };

  const handleSaveMealEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMealId || !eName.trim()) return;
    const payload = {
      mealType: eType,
      foodName: eName.trim(),
      calories: Number(eCal) || 0,
      protein: Number(ePro) || 0,
      carbs: Number(eCarb) || 0,
      fat: Number(eFat) || 0,
    };
    const updated =
      mode === "client" && clientToken
        ? await api.portalUpdateMeal(clientToken, editingMealId, payload)
        : await api.coachAlterMeal(clientId, editingMealId, {
            ...payload,
            coachFeedback: eFeedback.trim(),
          });

    setData(updated);
    setEditingMealId(null);
    flash(
      mode === "coach"
        ? "Meal altered & synced live to client!"
        : "Meal updated."
    );
  };

  const handleDeleteMeal = async (mealId: string) => {
    const updated =
      mode === "client" && clientToken
        ? await api.portalDeleteMeal(clientToken, mealId)
        : await api.coachDeleteMeal(clientId, mealId);
    setData(updated);
  };

  const isToday = selectedDate === getTodayStr();
  const remainingCal = data
    ? data.target.caloriesTarget - data.totals.calories
    : 0;

  return (
    <div className="space-y-4">
      {/* Date Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            title="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            title="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {!isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(getTodayStr())}
              className="ml-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
            >
              Today
            </button>
          )}
        </div>

        {mode === "coach" ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openTargetEditor}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Edit Targets
            </button>
            <button
              type="button"
              onClick={() => setShowAddMeal((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Suggest Meal
            </button>
          </div>
        ) : (
          <span className="text-xs font-medium text-slate-500">
            {remainingCal >= 0
              ? `${remainingCal} kcal left today`
              : `${Math.abs(remainingCal)} kcal over target`}
          </span>
        )}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {loading || !data ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-xs text-slate-400">
          Loading daily food & calories...
        </div>
      ) : (
        <>
          {/* Daily Calories & Macros Summary Card */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {mode === "coach"
                    ? `${clientName?.split(" ")[0] ?? "Client"}'s Daily Intake`
                    : "Daily Calories & Macros"}
                </p>
                <p className="mt-0.5 text-2xl font-bold text-slate-900">
                  {data.totals.calories}{" "}
                  <span className="text-sm font-normal text-slate-400">
                    / {data.target.caloriesTarget} kcal
                  </span>
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  remainingCal < -100
                    ? "bg-rose-50 text-rose-700"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {remainingCal >= 0
                  ? `${remainingCal} kcal remaining`
                  : `+${Math.abs(remainingCal)} kcal over`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <MacroBar
                label="Protein"
                value={data.totals.protein}
                target={data.target.proteinTarget}
                unit="g"
                accentClass="bg-indigo-600"
              />
              <MacroBar
                label="Carbs"
                value={data.totals.carbs}
                target={data.target.carbsTarget}
                unit="g"
                accentClass="bg-amber-500"
              />
              <MacroBar
                label="Fat"
                value={data.totals.fat}
                target={data.target.fatTarget}
                unit="g"
                accentClass="bg-emerald-500"
              />
            </div>

            {data.target.coachNote && !editingTargets && (
              <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3.5 py-2.5 text-xs text-slate-700 flex items-start gap-2">
                <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-indigo-900">Coach Note:</strong>{" "}
                  {data.target.coachNote}
                </span>
              </div>
            )}

            {/* Coach Target Editor */}
            {mode === "coach" && editingTargets && (
              <form
                onSubmit={handleSaveTargets}
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3"
              >
                <p className="text-xs font-bold text-slate-900">
                  Adjust Daily Targets & Guidance
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">
                      Calories
                    </label>
                    <input
                      type="number"
                      value={tCal}
                      onChange={(e) => setTCal(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">
                      Protein (g)
                    </label>
                    <input
                      type="number"
                      value={tPro}
                      onChange={(e) => setTPro(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">
                      Carbs (g)
                    </label>
                    <input
                      type="number"
                      value={tCarb}
                      onChange={(e) => setTCarb(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">
                      Fat (g)
                    </label>
                    <input
                      type="number"
                      value={tFat}
                      onChange={(e) => setTFat(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                  </div>
                </div>
                <input
                  value={tNote}
                  onChange={(e) => setTNote(e.target.value)}
                  placeholder="Daily guidance note for client (e.g., hit 160g protein, keep rice post-workout)..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTargets(false)}
                    className="rounded-lg px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200/60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Save Targets
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Add / Log Meal Form */}
          {showAddMeal && (
            <form
              onSubmit={handleAddMeal}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Utensils className="h-4 w-4 text-slate-500" />
                  {mode === "client"
                    ? "Log What You Ate"
                    : "Add Recommended Meal to Day"}
                </h3>
              </div>

              {mode === "client" && (
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => handleQuickPreset(p)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-900 hover:bg-white transition"
                    >
                      + {p.label} ({p.calories} kcal)
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold focus:border-slate-900 focus:outline-none"
                >
                  {MEAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={foodName}
                  onChange={(e) => setFoodName(e.target.value)}
                  placeholder="Food taken (e.g. Oats + 1 scoop whey + almonds)"
                  className="sm:col-span-3 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <input
                  required
                  type="number"
                  min={0}
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="Calories (kcal)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                />
                <input
                  type="number"
                  min={0}
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  placeholder="Protein (g)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                />
                <input
                  type="number"
                  min={0}
                  value={carbs}
                  onChange={(e) => setCarbs(e.target.value)}
                  placeholder="Carbs (g)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                />
                <input
                  type="number"
                  min={0}
                  value={fat}
                  onChange={(e) => setFat(e.target.value)}
                  placeholder="Fat (g)"
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium"
                />
              </div>

              {mode === "coach" && (
                <input
                  value={newMealFeedback}
                  onChange={(e) => setNewMealFeedback(e.target.value)}
                  placeholder="Optional note (e.g. Take this 60 mins post-workout)"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              )}

              <div className="flex justify-end gap-2">
                {mode === "coach" && (
                  <button
                    type="button"
                    onClick={() => setShowAddMeal(false)}
                    className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {mode === "client" ? "Log Meal" : "Add to Client's Day"}
                </button>
              </div>
            </form>
          )}

          {/* Logged Meals List */}
          <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Meals for {selectedDate} ({data.meals.length})
              </span>
              {mode === "coach" && (
                <span className="text-[11px] text-slate-500">
                  Click the pencil icon on any meal to alter items, macros, or leave feedback
                </span>
              )}
            </div>

            {data.meals.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No food logged for {selectedDate} yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.meals.map((m) =>
                  editingMealId === m.id ? (
                    <form
                      key={m.id}
                      onSubmit={handleSaveMealEdit}
                      className="p-4 space-y-2.5 bg-slate-50/70"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <select
                          value={eType}
                          onChange={(e) => setEType(e.target.value as MealType)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          {MEAL_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                        <input
                          required
                          value={eName}
                          onChange={(e) => setEName(e.target.value)}
                          className="sm:col-span-3 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        <input
                          type="number"
                          min={0}
                          value={eCal}
                          onChange={(e) => setECal(e.target.value)}
                          placeholder="kcal"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          value={ePro}
                          onChange={(e) => setEPro(e.target.value)}
                          placeholder="P (g)"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          value={eCarb}
                          onChange={(e) => setECarb(e.target.value)}
                          placeholder="C (g)"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          value={eFat}
                          onChange={(e) => setEFat(e.target.value)}
                          placeholder="F (g)"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      {mode === "coach" && (
                        <input
                          value={eFeedback}
                          onChange={(e) => setEFeedback(e.target.value)}
                          placeholder="Coach feedback or swap tip (e.g. Swap white rice for 150g oats or add 100g curd)..."
                          className="w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs"
                        />
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingMealId(null)}
                          className="rounded-lg px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200/60"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {mode === "coach" ? "Save Alteration" : "Save"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div key={m.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                              {m.mealType}
                            </span>
                            {m.editedByCoach && (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                                Adjusted by Coach
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-semibold text-slate-900">
                            {m.foodName}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            <strong className="text-slate-700">{m.calories} kcal</strong>{" "}
                            · P {m.protein}g · C {m.carbs}g · F {m.fat}g
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditMeal(m)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={
                              mode === "coach"
                                ? "Alter meal or add feedback"
                                : "Edit meal"
                            }
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMeal(m.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete meal"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {m.coachFeedback && (
                        <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3 py-2 text-xs text-indigo-900">
                          <strong>Coach tip:</strong> {m.coachFeedback}
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
