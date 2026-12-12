import { Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import { getCoachPlanAndUsage } from "./billing.js";

export const nutritionRouter = Router();

export const targetSchema = z.object({
  caloriesTarget: z.coerce.number().int().min(500).max(8000),
  proteinTarget: z.coerce.number().int().min(0).max(500),
  carbsTarget: z.coerce.number().int().min(0).max(1000),
  fatTarget: z.coerce.number().int().min(0).max(300),
  coachNote: z.string().optional().default(""),
});

export const createMealSchema = z.object({
  logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(["Breakfast", "Lunch", "Dinner", "Snack"]).default("Lunch"),
  foodName: z.string().min(1),
  calories: z.coerce.number().int().min(0).default(0),
  protein: z.coerce.number().int().min(0).default(0),
  carbs: z.coerce.number().int().min(0).default(0),
  fat: z.coerce.number().int().min(0).default(0),
  coachFeedback: z.string().optional().default(""),
});

export const updateMealSchema = z.object({
  mealType: z.enum(["Breakfast", "Lunch", "Dinner", "Snack"]).optional(),
  foodName: z.string().min(1).optional(),
  calories: z.coerce.number().int().min(0).optional(),
  protein: z.coerce.number().int().min(0).optional(),
  carbs: z.coerce.number().int().min(0).optional(),
  fat: z.coerce.number().int().min(0).optional(),
  coachFeedback: z.string().optional(),
});

export function getDailyNutrition(clientId: string, dateStr?: string) {
  const date =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? dateStr
      : new Date().toISOString().slice(0, 10);

  let targetRow = db
    .prepare("SELECT * FROM nutrition_targets WHERE client_id = ?")
    .get(clientId) as Record<string, unknown> | undefined;

  if (!targetRow) {
    db.prepare(`
      INSERT OR IGNORE INTO nutrition_targets (client_id, calories_target, protein_target, carbs_target, fat_target, coach_note)
      VALUES (?, 2200, 150, 220, 65, '')
    `).run(clientId);
    targetRow = db
      .prepare("SELECT * FROM nutrition_targets WHERE client_id = ?")
      .get(clientId) as Record<string, unknown>;
  }

  const mealRows = db
    .prepare(
      `SELECT * FROM food_logs
       WHERE client_id = ? AND log_date = ?
       ORDER BY rowid ASC`
    )
    .all(clientId, date) as Record<string, unknown>[];

  const meals = mealRows.map((r) => ({
    id: String(r.id),
    clientId: String(r.client_id),
    logDate: String(r.log_date),
    mealType: String(r.meal_type),
    foodName: String(r.food_name),
    calories: Number(r.calories),
    protein: Number(r.protein),
    carbs: Number(r.carbs),
    fat: Number(r.fat),
    coachFeedback: String(r.coach_feedback || ""),
    editedByCoach: Boolean(r.edited_by_coach),
  }));

  const totals = meals.reduce(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      protein: acc.protein + m.protein,
      carbs: acc.carbs + m.carbs,
      fat: acc.fat + m.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const recentDates = (
    db
      .prepare(
        `SELECT DISTINCT log_date FROM food_logs
         WHERE client_id = ? ORDER BY log_date DESC LIMIT 14`
      )
      .all(clientId) as { log_date: string }[]
  ).map((d) => d.log_date);

  return {
    date,
    target: {
      caloriesTarget: Number(targetRow.calories_target),
      proteinTarget: Number(targetRow.protein_target),
      carbsTarget: Number(targetRow.carbs_target),
      fatTarget: Number(targetRow.fat_target),
      coachNote: String(targetRow.coach_note || ""),
    },
    meals,
    totals,
    recentDates,
  };
}

// GET /api/nutrition/:clientId?date=YYYY-MM-DD
nutritionRouter.get("/:clientId", (req, res) => {
  const { clientId } = req.params;
  const date = typeof req.query.date === "string" ? req.query.date : undefined;
  const exists = db.prepare("SELECT id FROM clients WHERE id = ?").get(clientId);
  if (!exists) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  res.json(getDailyNutrition(clientId, date));
});

// PUT /api/nutrition/:clientId/target — Premium: Coach sets or alters daily calorie/macro targets & note
nutritionRouter.put("/:clientId/target", (req, res) => {
  if (req.user?.role === "coach" && !getCoachPlanAndUsage(req.user.userId).premiumUnlocked) {
    res.status(402).json({
      code: "PREMIUM_REQUIRED",
      feature: "Daily Food & Calories Coaching",
      error: "Setting & altering client food targets is a Premium feature. Upgrade to Pro (₹250/mo) or Scale (₹500/mo).",
    });
    return;
  }
  const { clientId } = req.params;
  const parsed = targetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid nutrition targets", details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  db.prepare(`
    INSERT INTO nutrition_targets (client_id, calories_target, protein_target, carbs_target, fat_target, coach_note, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(client_id) DO UPDATE SET
      calories_target = excluded.calories_target,
      protein_target = excluded.protein_target,
      carbs_target = excluded.carbs_target,
      fat_target = excluded.fat_target,
      coach_note = excluded.coach_note,
      updated_at = datetime('now')
  `).run(clientId, d.caloriesTarget, d.proteinTarget, d.carbsTarget, d.fatTarget, d.coachNote.trim());

  const date = typeof req.query.date === "string" ? req.query.date : undefined;
  res.json(getDailyNutrition(clientId, date));
});

// POST /api/nutrition/:clientId/meals — Premium: Coach adds a recommended meal directly to client's day
nutritionRouter.post("/:clientId/meals", (req, res) => {
  if (req.user?.role === "coach" && !getCoachPlanAndUsage(req.user.userId).premiumUnlocked) {
    res.status(402).json({
      code: "PREMIUM_REQUIRED",
      feature: "Daily Food & Calories Coaching",
      error: "Suggesting and altering daily meals is a Premium feature. Upgrade to Pro (₹250/mo) or Scale (₹500/mo).",
    });
    return;
  }
  const { clientId } = req.params;
  const parsed = createMealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid meal payload", details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  const id = `food-${Date.now()}`;
  db.prepare(`
    INSERT INTO food_logs (id, client_id, log_date, meal_type, food_name, calories, protein, carbs, fat, coach_feedback, edited_by_coach)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    id,
    clientId,
    d.logDate,
    d.mealType,
    d.foodName.trim(),
    d.calories,
    d.protein,
    d.carbs,
    d.fat,
    d.coachFeedback.trim()
  );

  res.status(201).json(getDailyNutrition(clientId, d.logDate));
});

// PATCH /api/nutrition/:clientId/meals/:mealId — Premium: Coach alters food/calories/macros or leaves feedback
nutritionRouter.patch("/:clientId/meals/:mealId", (req, res) => {
  if (req.user?.role === "coach" && !getCoachPlanAndUsage(req.user.userId).premiumUnlocked) {
    res.status(402).json({
      code: "PREMIUM_REQUIRED",
      feature: "Daily Food & Calories Coaching",
      error: "Altering client meals is a Premium feature. Upgrade to Pro (₹250/mo) or Scale (₹500/mo).",
    });
    return;
  }
  const { clientId, mealId } = req.params;
  const parsed = updateMealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid meal update", details: parsed.error.flatten() });
    return;
  }

  const existing = db
    .prepare("SELECT log_date FROM food_logs WHERE id = ? AND client_id = ?")
    .get(mealId, clientId) as { log_date: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: "Meal log not found" });
    return;
  }

  const d = parsed.data;
  db.prepare(`
    UPDATE food_logs
    SET meal_type = COALESCE(?, meal_type),
        food_name = COALESCE(?, food_name),
        calories = COALESCE(?, calories),
        protein = COALESCE(?, protein),
        carbs = COALESCE(?, carbs),
        fat = COALESCE(?, fat),
        coach_feedback = COALESCE(?, coach_feedback),
        edited_by_coach = 1
    WHERE id = ? AND client_id = ?
  `).run(
    d.mealType ?? null,
    d.foodName?.trim() ?? null,
    d.calories ?? null,
    d.protein ?? null,
    d.carbs ?? null,
    d.fat ?? null,
    d.coachFeedback !== undefined ? d.coachFeedback.trim() : null,
    mealId,
    clientId
  );

  res.json(getDailyNutrition(clientId, existing.log_date));
});

// DELETE /api/nutrition/:clientId/meals/:mealId
nutritionRouter.delete("/:clientId/meals/:mealId", (req, res) => {
  const { clientId, mealId } = req.params;
  const existing = db
    .prepare("SELECT log_date FROM food_logs WHERE id = ? AND client_id = ?")
    .get(mealId, clientId) as { log_date: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: "Meal log not found" });
    return;
  }

  db.prepare("DELETE FROM food_logs WHERE id = ? AND client_id = ?").run(mealId, clientId);
  res.json(getDailyNutrition(clientId, existing.log_date));
});
