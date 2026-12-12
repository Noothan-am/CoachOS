import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "../db/database.js";
import {
  getAllCheckIns,
  getAllMessages,
  getAllPrograms,
  getClientById,
  getOfficeHours,
} from "../db/queries.js";
import { requireClientAuth, signAuthToken } from "../middleware/auth.js";
import { provisionClientInDb } from "./clients.js";
import {
  createMealSchema,
  getDailyNutrition,
  updateMealSchema,
} from "./nutrition.js";

export const clientAuthRouter = Router();
export const portalRouter = Router();

const NICHE_LABELS: Record<string, string> = {
  fitness: "Fitness Coaching",
  career: "Career Mentoring",
  tutor: "Study & Exam Coaching",
};

function getRealCoachInfo(clientRow: Record<string, unknown>) {
  const coachId = String(clientRow.coach_id || "");
  let coachRow = coachId
    ? (db
        .prepare("SELECT name, handle, email, bio, niche FROM users WHERE id = ?")
        .get(coachId) as Record<string, unknown> | undefined)
    : undefined;

  if (!coachRow) {
    coachRow = db
      .prepare("SELECT name, handle, email, bio, niche FROM users WHERE role = 'coach' ORDER BY rowid ASC LIMIT 1")
      .get() as Record<string, unknown> | undefined;
  }

  return {
    name: String(coachRow?.name || "Your Coach"),
    handle: String(coachRow?.handle || "@coach"),
    email: String(coachRow?.email || ""),
    bio: String(coachRow?.bio || "Personal coaching & progress tracking."),
    nicheLabel: NICHE_LABELS[String(clientRow.niche)] ?? "Personal Coaching",
  };
}

function isOutsideOfficeHours(startTime: string, endTime: string): boolean {
  const now = new Date();
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = (sh || 9) * 60 + (sm || 0);
  const endMins = (eh || 18) * 60 + (em || 0);
  return currentMins < startMins || currentMins > endMins;
}

function buildPortalPayload(clientId: string) {
  const rawRow = db.prepare("SELECT * FROM clients WHERE id = ?").get(clientId) as
    | Record<string, unknown>
    | undefined;
  const client = getClientById(clientId);
  if (!client || !rawRow) return null;

  const allPrograms = getAllPrograms();
  const program =
    allPrograms.find((p) => p.id === client.programId) ?? null;

  const checkIns = getAllCheckIns().filter((c) => c.clientId === clientId);
  const messages = getAllMessages(clientId);
  const officeHours = getOfficeHours();
  const coachMeta = getRealCoachInfo(rawRow);

  return {
    client,
    coach: {
      ...coachMeta,
      officeHours,
    },
    program,
    checkIns,
    messages,
  };
}

// POST /api/client-auth/login — STRICTLY requires client to exist AND be onboarded by coach!
clientAuthRouter.post("/login", (req, res) => {
  const parsed = z
    .object({
      email: z.string().email(),
      password: z.string().min(1),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Please enter a valid email and password." });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const row = db
    .prepare("SELECT id, email, password_hash, onboarded FROM clients WHERE LOWER(email) = ?")
    .get(email) as
    | { id: string; email: string; password_hash: string; onboarded: number }
    | undefined;

  if (!row) {
    res.status(403).json({
      code: "NOT_ONBOARDED",
      error: "Access blocked. Only clients onboarded by a coach can sign in here.",
    });
    return;
  }

  if (!row.onboarded) {
    res.status(403).json({
      code: "NOT_ONBOARDED",
      error:
        "Access blocked. Your account is pending coach onboarding — please wait for your coach to activate your access.",
    });
    return;
  }

  const valid = row.password_hash
    ? bcrypt.compareSync(parsed.data.password, row.password_hash)
    : parsed.data.password === "client123";

  if (!valid) {
    res.status(401).json({ error: "Incorrect password." });
    return;
  }

  const token = signAuthToken({
    userId: row.id,
    email: row.email,
    role: "client",
  });

  res.json({
    token,
    portal: buildPortalPayload(row.id),
  });
});

// POST /api/client-auth/request-access — Creates a PENDING (blocked) client until coach approves & onboards
clientAuthRouter.post("/request-access", (req, res) => {
  const parsed = z
    .object({
      name: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(4),
      niche: z.enum(["fitness", "career", "tutor"]).default("fitness"),
      goal: z.string().optional().default("Make steady weekly progress"),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Please fill out name, email, and a 4+ char password." });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const existing = db
    .prepare("SELECT id, onboarded FROM clients WHERE LOWER(email) = ?")
    .get(email) as { id: string; onboarded: number } | undefined;

  if (existing) {
    res.status(409).json({
      error: existing.onboarded
        ? "This account is already active — please sign in."
        : "Your access request is already pending coach approval.",
    });
    return;
  }

  provisionClientInDb(
    {
      niche: parsed.data.niche,
      name: parsed.data.name,
      email,
      goal: parsed.data.goal,
      tier: "Starter",
      monthlyFee: 99,
      injuriesOrConstraints: "None reported",
      equipmentOrTools: "Standard setup",
      password: parsed.data.password,
      onboarded: false,
      notes: "Requested client portal access — awaiting coach onboarding.",
    },
    "Requested access to CoachOS. Waiting for coach approval to unlock client portal."
  );

  res.status(201).json({
    pending: true,
    message:
      "Request submitted! Your account is blocked until your coach approves and onboards you.",
  });
});

// All /api/portal/* routes require valid client JWT
portalRouter.use(requireClientAuth);

// GET /api/portal/me
portalRouter.get("/me", (req, res) => {
  const payload = buildPortalPayload(req.user!.userId);
  if (!payload) {
    res.status(404).json({ error: "Client account not found" });
    return;
  }
  res.json(payload);
});

// PATCH /api/portal/me — Client updates their own details (goal, constraints, equipment)
portalRouter.patch("/me", (req, res) => {
  const parsed = z
    .object({
      goal: z.string().min(1).optional(),
      injuriesOrConstraints: z.string().optional(),
      equipmentOrTools: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid profile update" });
    return;
  }

  const d = parsed.data;
  db.prepare(`
    UPDATE clients
    SET goal = COALESCE(?, goal),
        injuries_or_constraints = COALESCE(?, injuries_or_constraints),
        equipment_or_tools = COALESCE(?, equipment_or_tools)
    WHERE id = ?
  `).run(
    d.goal ?? null,
    d.injuriesOrConstraints ?? null,
    d.equipmentOrTools ?? null,
    req.user!.userId
  );

  res.json(buildPortalPayload(req.user!.userId));
});

// POST /api/portal/habits/:habitId/toggle
portalRouter.post("/habits/:habitId/toggle", (req, res) => {
  const clientId = req.user!.userId;
  const { habitId } = req.params;
  const habit = db
    .prepare("SELECT completed, streak FROM client_habits WHERE client_id = ? AND id = ?")
    .get(clientId, habitId) as { completed: number; streak: number } | undefined;

  if (!habit) {
    res.status(404).json({ error: "Habit not found" });
    return;
  }

  const nextCompleted = habit.completed ? 0 : 1;
  const nextStreak = nextCompleted ? habit.streak + 1 : Math.max(0, habit.streak - 1);

  db.prepare(
    "UPDATE client_habits SET completed = ?, streak = ? WHERE client_id = ? AND id = ?"
  ).run(nextCompleted, nextStreak, clientId, habitId);
  db.prepare("UPDATE clients SET days_since_active = 0 WHERE id = ?").run(clientId);

  res.json(buildPortalPayload(clientId));
});

// POST /api/portal/workout-logs
portalRouter.post("/workout-logs", (req, res) => {
  const clientId = req.user!.userId;
  const parsed = z
    .object({
      taskId: z.string().min(1),
      taskName: z.string().optional(),
      completed: z.boolean().default(true),
      formClipUrl: z.string().optional(),
      formClipLabel: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Invalid log payload" });
    return;
  }

  db.prepare(
    `INSERT INTO workout_logs (id, client_id, task_id, sets_json, form_clip_url)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    `wlog-${Date.now()}`,
    clientId,
    parsed.data.taskId,
    JSON.stringify([{ setNumber: 1, weight: 0, reps: 10, completed: parsed.data.completed }]),
    parsed.data.formClipUrl ?? null
  );

  // Forward uploaded form clips/photos directly to Coach Messages so coach never misses them
  if (parsed.data.formClipUrl) {
    const label = parsed.data.formClipLabel || "form_clip";
    const taskTitle = parsed.data.taskName ? ` for ${parsed.data.taskName}` : "";
    db.prepare(`
      INSERT INTO messages (id, client_id, sender, text, timestamp_label, attachment_label, attachment_url)
      VALUES (?, ?, 'client', ?, 'Just now', ?, ?)
    `).run(
      `m-clip-${Date.now()}`,
      clientId,
      `Uploaded form check${taskTitle}`,
      label,
      parsed.data.formClipUrl
    );
  }

  db.prepare(
    "UPDATE clients SET days_since_active = 0, status = 'on_track' WHERE id = ?"
  ).run(clientId);

  res.status(201).json(buildPortalPayload(clientId));
});

// POST /api/portal/check-ins
portalRouter.post("/check-ins", (req, res) => {
  const clientId = req.user!.userId;
  const parsed = z
    .object({
      primaryMetricValue: z.coerce.number(),
      workoutsOrTasksCompleted: z.coerce.number().int().min(0).default(4),
      sleepOrFocusScore: z.coerce.number().int().min(1).max(10).default(8),
      energyOrConfidenceScore: z.coerce.number().int().min(1).max(10).default(8),
      wins: z.string().min(1),
      struggles: z.string().optional().default(""),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Please fill in your metric and weekly update." });
    return;
  }

  const client = getClientById(clientId);
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }

  const input = parsed.data;
  const history = client.metricsHistory as { primary: number; secondary: number }[];
  const prevPrimary = history[history.length - 1]?.primary ?? input.primaryMetricValue;
  const firstPrimary = history[0]?.primary ?? prevPrimary;
  const prevSecondary = history[history.length - 1]?.secondary ?? 80;
  const delta = Number((input.primaryMetricValue - prevPrimary).toFixed(1));
  const weekNum = history.length + 1;
  const adherencePercent = Math.min(100, Math.round((input.workoutsOrTasksCompleted / 4) * 100));

  db.prepare(`
    INSERT INTO check_ins (
      id, client_id, niche, week_label, submitted_at, status, primary_metric_value,
      primary_metric_delta, workouts_completed, workouts_planned, sleep_or_focus_score,
      energy_or_confidence_score, adherence_percent, wins, struggles, photos_json
    ) VALUES (?, ?, ?, ?, 'Just now', 'pending', ?, ?, ?, 4, ?, ?, ?, ?, ?, ?)
  `).run(
    `chk-${Date.now()}`,
    clientId,
    String(client.niche),
    `Week ${weekNum} Check-In`,
    input.primaryMetricValue,
    delta,
    input.workoutsOrTasksCompleted,
    input.sleepOrFocusScore,
    input.energyOrConfidenceScore,
    adherencePercent,
    input.wins.trim(),
    input.struggles.trim() || "None this week.",
    JSON.stringify({
      beforeLabel: "Week 1 Baseline",
      beforeStat: `${firstPrimary}`,
      currentLabel: `Week ${weekNum}`,
      currentStat: `${input.primaryMetricValue}`,
    })
  );

  db.prepare(`
    INSERT INTO client_metrics (client_id, week_label, primary_val, secondary_val, adherence)
    VALUES (?, ?, ?, ?, ?)
  `).run(clientId, `Wk ${weekNum}`, input.primaryMetricValue, prevSecondary + 2.5, adherencePercent);

  db.prepare(
    "UPDATE clients SET days_since_active = 0, status = 'on_track', adherence_score = ? WHERE id = ?"
  ).run(adherencePercent, clientId);

  res.status(201).json(buildPortalPayload(clientId));
});

// POST /api/portal/messages — Client messages their coach
portalRouter.post("/messages", (req, res) => {
  const clientId = req.user!.userId;
  const parsed = z
    .object({
      text: z.string().optional().default(""),
      attachmentLabel: z.string().optional(),
      attachmentUrl: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success || (!parsed.data.text.trim() && !parsed.data.attachmentUrl)) {
    res.status(400).json({ error: "Please enter a message or attach a file." });
    return;
  }

  db.prepare(`
    INSERT INTO messages (id, client_id, sender, text, timestamp_label, attachment_label, attachment_url)
    VALUES (?, ?, 'client', ?, 'Just now', ?, ?)
  `).run(
    `m-${Date.now()}`,
    clientId,
    parsed.data.text.trim(),
    parsed.data.attachmentLabel ?? null,
    parsed.data.attachmentUrl ?? null
  );

  db.prepare("UPDATE clients SET days_since_active = 0 WHERE id = ?").run(clientId);

  const hours = getOfficeHours();
  if (hours.enabled && isOutsideOfficeHours(hours.startTime, hours.endTime)) {
    db.prepare(`
      INSERT INTO messages (id, client_id, sender, text, timestamp_label)
      VALUES (?, ?, 'system', ?, 'Just now')
    `).run(
      `m-auto-${Date.now() + 1}`,
      clientId,
      `Office Hours Auto-Reply: "${hours.autoReplyMessage}"`
    );
  }

  res.status(201).json(buildPortalPayload(clientId));
});

// ==================== CLIENT PORTAL DAILY FOOD & CALORIES ====================

// GET /api/portal/nutrition?date=YYYY-MM-DD
portalRouter.get("/nutrition", (req, res) => {
  const clientId = req.user!.userId;
  const date = typeof req.query.date === "string" ? req.query.date : undefined;
  res.json(getDailyNutrition(clientId, date));
});

// POST /api/portal/nutrition/meals — Client logs a daily meal
portalRouter.post("/nutrition/meals", (req, res) => {
  const clientId = req.user!.userId;
  const parsed = createMealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please enter meal name and nutrition info." });
    return;
  }
  const d = parsed.data;
  db.prepare(`
    INSERT INTO food_logs (id, client_id, log_date, meal_type, food_name, calories, protein, carbs, fat, coach_feedback, edited_by_coach)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0)
  `).run(
    `food-${Date.now()}`,
    clientId,
    d.logDate,
    d.mealType,
    d.foodName.trim(),
    d.calories,
    d.protein,
    d.carbs,
    d.fat
  );
  db.prepare("UPDATE clients SET days_since_active = 0 WHERE id = ?").run(clientId);
  res.status(201).json(getDailyNutrition(clientId, d.logDate));
});

// PATCH /api/portal/nutrition/meals/:mealId — Client updates their own logged meal
portalRouter.patch("/nutrition/meals/:mealId", (req, res) => {
  const clientId = req.user!.userId;
  const { mealId } = req.params;
  const parsed = updateMealSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid meal update" });
    return;
  }
  const existing = db
    .prepare("SELECT log_date FROM food_logs WHERE id = ? AND client_id = ?")
    .get(mealId, clientId) as { log_date: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: "Meal not found" });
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
        fat = COALESCE(?, fat)
    WHERE id = ? AND client_id = ?
  `).run(
    d.mealType ?? null,
    d.foodName?.trim() ?? null,
    d.calories ?? null,
    d.protein ?? null,
    d.carbs ?? null,
    d.fat ?? null,
    mealId,
    clientId
  );
  res.json(getDailyNutrition(clientId, existing.log_date));
});

// DELETE /api/portal/nutrition/meals/:mealId
portalRouter.delete("/nutrition/meals/:mealId", (req, res) => {
  const clientId = req.user!.userId;
  const { mealId } = req.params;
  const existing = db
    .prepare("SELECT log_date FROM food_logs WHERE id = ? AND client_id = ?")
    .get(mealId, clientId) as { log_date: string } | undefined;
  if (!existing) {
    res.status(404).json({ error: "Meal not found" });
    return;
  }
  db.prepare("DELETE FROM food_logs WHERE id = ? AND client_id = ?").run(mealId, clientId);
  res.json(getDailyNutrition(clientId, existing.log_date));
});
