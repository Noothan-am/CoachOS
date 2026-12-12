import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "../db/database.js";
import { getAllClients, getClientById } from "../db/queries.js";
import { getCoachPlanAndUsage } from "./billing.js";

export const clientsRouter = Router();

const AVATAR_COLORS = [
  "bg-indigo-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-sky-600",
  "bg-amber-600",
  "bg-rose-600",
];

const createClientSchema = z.object({
  niche: z.enum(["fitness", "career", "tutor"]).default("fitness"),
  name: z.string().min(1),
  email: z.string().email(),
  goal: z.string().optional().default("Consistent weekly progress"),
  tier: z.enum(["1:1 Elite", "Hybrid Cohort", "Starter"]).default("1:1 Elite"),
  monthlyFee: z.coerce.number().min(0).default(149),
  injuriesOrConstraints: z.string().optional().default("None reported"),
  equipmentOrTools: z.string().optional().default("Standard setup"),
  notes: z.string().optional(),
  password: z.string().min(4).optional(),
  onboarded: z.boolean().optional().default(true),
  startingMetric: z.coerce.number().optional(),
  coachId: z.string().optional(),
});

const workoutLogSchema = z.object({
  taskId: z.string().min(1),
  sets: z.array(
    z.object({
      setNumber: z.number(),
      weight: z.number(),
      reps: z.number(),
      completed: z.boolean(),
    })
  ),
  formClipUrl: z.string().optional(),
});

export function provisionClientInDb(input: z.infer<typeof createClientSchema>, welcomeText?: string) {
  const id = `cli-${Date.now()}`;
  const initials =
    input.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? "")
      .join("") || "NC";

  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM clients").get() as { cnt: number };
  const color = AVATAR_COLORS[countRow.cnt % AVATAR_COLORS.length];

  const defaultProg = db
    .prepare("SELECT id FROM programs WHERE niche = ? LIMIT 1")
    .get(input.niche) as { id: string } | undefined;

  const joinedDate = new Date().toISOString().slice(0, 10);
  const passwordHash = bcrypt.hashSync(input.password?.trim() || "changeme123", 10);

  db.prepare(`
    INSERT INTO clients (
      id, coach_id, niche, name, email, avatar_initials, avatar_color, goal, tier,
      monthly_fee, status, days_since_active, adherence_score, program_id,
      joined_date, next_billing_date, injuries_or_constraints, equipment_or_tools, notes, password_hash, onboarded
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'on_track', 0, 100, ?, ?, 'Next Month', ?, ?, ?, ?, ?)
  `).run(
    id,
    input.coachId ?? "",
    input.niche,
    input.name.trim(),
    input.email.trim().toLowerCase(),
    initials,
    color,
    input.goal.trim() || "Consistent weekly progress",
    input.tier,
    input.monthlyFee,
    defaultProg?.id ?? "",
    joinedDate,
    input.injuriesOrConstraints.trim() || "None reported",
    input.equipmentOrTools.trim() || "Standard setup",
    input.notes?.trim() || "",
    passwordHash,
    input.onboarded ? 1 : 0
  );

  if (typeof input.startingMetric === "number" && !Number.isNaN(input.startingMetric)) {
    db.prepare(`
      INSERT INTO client_metrics (client_id, week_label, primary_val, secondary_val, adherence)
      VALUES (?, 'Wk 1', ?, 0, 100)
    `).run(id, input.startingMetric);
  }

  const defaultHabits =
    input.niche === "fitness"
      ? [
          ["h-steps", "Daily Steps", "10,000 steps"],
          ["h-protein", "Protein Target", "150g protein"],
          ["h-water", "Hydration", "3.5L water"],
          ["h-sleep", "Recovery Sleep", "7.5+ hrs"],
        ]
      : input.niche === "career"
        ? [
            ["h-dsa", "DSA Practice", "2 timed problems"],
            ["h-outreach", "Warm Referrals", "3 DMs / day"],
          ]
        : [
            ["h-focus", "Deep Focus Blocks", "4 pomodoros"],
            ["h-err", "Error Log Review", "20 mins"],
          ];

  const insertHabit = db.prepare(
    `INSERT INTO client_habits (id, client_id, label, target, completed, streak)
     VALUES (?, ?, ?, ?, 0, 1)`
  );
  for (const [hid, label, target] of defaultHabits) {
    insertHabit.run(hid, id, label, target);
  }

  db.prepare(
    `INSERT INTO messages (id, client_id, sender, text, timestamp_label)
     VALUES (?, ?, 'system', ?, 'Just now')`
  ).run(
    `m-welcome-${Date.now()}`,
    id,
    welcomeText ??
      `Auto-onboarded via ${input.tier} ($${input.monthlyFee}/mo). Waiver signed & starter program assigned.`
  );

  return getClientById(id)!;
}

clientsRouter.get("/", (req, res) => {
  const niche = typeof req.query.niche === "string" ? req.query.niche : undefined;
  let clients = getAllClients(niche, req.user?.userId);

  if (typeof req.query.status === "string" && req.query.status !== "all") {
    clients = clients.filter((c) => c.status === req.query.status);
  }
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const q = req.query.search.toLowerCase();
    clients = clients.filter(
      (c) =>
        String(c.name).toLowerCase().includes(q) ||
        String(c.goal).toLowerCase().includes(q)
    );
  }

  res.json({ clients });
});

clientsRouter.get("/:id", (req, res) => {
  const client = getClientById(req.params.id);
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  res.json({ client });
});

clientsRouter.post("/", (req, res) => {
  const parsed = createClientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid client payload", details: parsed.error.flatten() });
    return;
  }
  const coachId = req.user!.userId;
  const billing = getCoachPlanAndUsage(coachId);
  if (parsed.data.onboarded !== false && billing.activeClientCount >= billing.maxClients) {
    res.status(402).json({
      code: "CLIENT_LIMIT_REACHED",
      currentPlan: billing.plan,
      activeClientCount: billing.activeClientCount,
      maxClients: billing.maxClients,
      error: `You've reached your ${billing.planInfo.name} limit of ${billing.maxClients} clients. Upgrade to Pro (₹250/mo for 20 clients) or Scale (₹500/mo for 100 clients) to add more.`,
    });
    return;
  }

  const existingEmail = db
    .prepare("SELECT id FROM clients WHERE LOWER(email) = ?")
    .get(parsed.data.email.trim().toLowerCase());
  if (existingEmail) {
    res.status(409).json({ error: "A client with this email already exists." });
    return;
  }
  const client = provisionClientInDb({
    ...parsed.data,
    coachId,
  });
  res.status(201).json({ client, billing: getCoachPlanAndUsage(coachId) });
});

clientsRouter.patch("/:id", (req, res) => {
  const existing = getClientById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  const updates = z
    .object({
      goal: z.string().optional(),
      notes: z.string().optional(),
      status: z.enum(["on_track", "slipping", "at_risk"]).optional(),
      injuriesOrConstraints: z.string().optional(),
      equipmentOrTools: z.string().optional(),
      programId: z.string().optional(),
      onboarded: z.boolean().optional(),
    })
    .safeParse(req.body);

  if (!updates.success) {
    res.status(400).json({ error: "Invalid update payload" });
    return;
  }

  const d = updates.data;
  db.prepare(`
    UPDATE clients
    SET goal = COALESCE(?, goal),
        notes = COALESCE(?, notes),
        status = COALESCE(?, status),
        injuries_or_constraints = COALESCE(?, injuries_or_constraints),
        equipment_or_tools = COALESCE(?, equipment_or_tools),
        program_id = COALESCE(?, program_id),
        onboarded = COALESCE(?, onboarded)
    WHERE id = ?
  `).run(
    d.goal ?? null,
    d.notes ?? null,
    d.status ?? null,
    d.injuriesOrConstraints ?? null,
    d.equipmentOrTools ?? null,
    d.programId ?? null,
    d.onboarded === undefined ? null : d.onboarded ? 1 : 0,
    req.params.id
  );

  res.json({ client: getClientById(req.params.id) });
});

clientsRouter.patch("/:id/onboarding", (req, res) => {
  const existing = getClientById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  const parsed = z.object({ onboarded: z.boolean() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "onboarded boolean is required" });
    return;
  }

  const coachId = req.user!.userId;
  if (parsed.data.onboarded && !existing.onboarded) {
    const billing = getCoachPlanAndUsage(coachId);
    if (billing.activeClientCount >= billing.maxClients) {
      res.status(402).json({
        code: "CLIENT_LIMIT_REACHED",
        currentPlan: billing.plan,
        activeClientCount: billing.activeClientCount,
        maxClients: billing.maxClients,
        error: `You've reached your ${billing.planInfo.name} limit of ${billing.maxClients} clients. Upgrade to add more clients.`,
      });
      return;
    }
  }

  db.prepare(
    "UPDATE clients SET onboarded = ?, coach_id = CASE WHEN coach_id = '' THEN ? ELSE coach_id END WHERE id = ?"
  ).run(parsed.data.onboarded ? 1 : 0, coachId, req.params.id);
  res.json({
    client: getClientById(req.params.id),
    billing: getCoachPlanAndUsage(coachId),
  });
});

clientsRouter.delete("/:id", (req, res) => {
  const info = db.prepare("DELETE FROM clients WHERE id = ?").run(req.params.id);
  if (info.changes === 0) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  res.json({ deleted: true });
});

clientsRouter.post("/:id/habits/:habitId/toggle", (req, res) => {
  const { id, habitId } = req.params;
  const habit = db
    .prepare("SELECT completed, streak FROM client_habits WHERE client_id = ? AND id = ?")
    .get(id, habitId) as { completed: number; streak: number } | undefined;

  if (!habit) {
    res.status(404).json({ error: "Habit not found" });
    return;
  }

  const nextCompleted = habit.completed ? 0 : 1;
  const nextStreak = nextCompleted ? habit.streak + 1 : Math.max(0, habit.streak - 1);

  db.prepare(
    "UPDATE client_habits SET completed = ?, streak = ? WHERE client_id = ? AND id = ?"
  ).run(nextCompleted, nextStreak, id, habitId);

  db.prepare("UPDATE clients SET days_since_active = 0 WHERE id = ?").run(id);

  res.json({ client: getClientById(id) });
});

clientsRouter.post("/:id/workout-logs", (req, res) => {
  const client = getClientById(req.params.id);
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  const parsed = workoutLogSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid workout log", details: parsed.error.flatten() });
    return;
  }

  const logId = `wlog-${Date.now()}`;
  db.prepare(
    `INSERT INTO workout_logs (id, client_id, task_id, sets_json, form_clip_url)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    logId,
    req.params.id,
    parsed.data.taskId,
    JSON.stringify(parsed.data.sets),
    parsed.data.formClipUrl ?? null
  );

  db.prepare(
    "UPDATE clients SET days_since_active = 0, status = 'on_track' WHERE id = ?"
  ).run(req.params.id);

  res.status(201).json({ id: logId, client: getClientById(req.params.id) });
});
