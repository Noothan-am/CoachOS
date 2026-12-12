import { Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import { getAllClients, getAllPrograms, getClientById } from "../db/queries.js";
import { getCoachPlanAndUsage } from "./billing.js";

export const programsRouter = Router();

const createProgramSchema = z.object({
  title: z.string().min(1),
  niche: z.enum(["fitness", "career", "tutor"]).default("fitness"),
  durationWeeks: z.coerce.number().int().min(1).default(8),
  level: z.string().optional().default("Custom"),
  firstDayLabel: z.string().optional().default("Day 1 — Core Session"),
  clientId: z.string().optional(),
});

const cloneProgramSchema = z.object({
  clientId: z.string().min(1),
  title: z.string().optional(),
});

const addDaySchema = z.object({
  dayLabel: z.string().min(1),
  focus: z.string().optional().default(""),
});

const addTaskSchema = z.object({
  name: z.string().min(1),
  category: z.string().default("Core"),
  sets: z.coerce.number().int().min(1).default(3),
  repsOrDuration: z.string().default("10 reps"),
  restSeconds: z.coerce.number().int().min(0).default(60),
  rpeTarget: z.string().optional(),
  videoUrl: z.string().default(""),
  cue: z.string().default(""),
  meta: z.record(z.union([z.string(), z.number()])).optional(),
});

const updateTaskSchema = z.object({
  name: z.string().min(1).optional(),
  category: z.string().optional(),
  sets: z.coerce.number().int().min(1).optional(),
  repsOrDuration: z.string().optional(),
  restSeconds: z.coerce.number().int().min(0).optional(),
  rpeTarget: z.string().optional(),
  videoUrl: z.string().optional(),
  cue: z.string().optional(),
});

const swapTaskSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  videoUrl: z.string().default(""),
  cue: z.string().default(""),
});

programsRouter.get("/", (req, res) => {
  const niche = typeof req.query.niche === "string" ? req.query.niche : undefined;
  res.json({ programs: getAllPrograms(niche, req.user?.userId) });
});

// POST /api/programs — Create a brand-new plan (Freemium allows 1 plan; Pro/Scale unlocks unlimited)
programsRouter.post("/", (req, res) => {
  const coachId = req.user!.userId;
  const billing = getCoachPlanAndUsage(coachId);
  const existingPrograms = getAllPrograms(undefined, coachId);
  if (!billing.premiumUnlocked && existingPrograms.length >= 1) {
    res.status(402).json({
      code: "PREMIUM_REQUIRED",
      feature: "Unlimited Plans & Custom Templates",
      currentPlan: billing.plan,
      error: "Freemium includes 1 plan. Upgrade to Pro (₹250/mo) or Scale (₹500/mo) for unlimited custom plans.",
    });
    return;
  }

  const parsed = createProgramSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid program payload", details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const programId = `prog-${Date.now()}`;
  const dayId = `day-${Date.now()}`;
  const assigned = d.clientId ? [d.clientId] : [];

  db.prepare(`
    INSERT INTO programs (id, coach_id, niche, title, duration_weeks, level, assigned_client_ids_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(programId, coachId, d.niche, d.title.trim(), d.durationWeeks, d.level, JSON.stringify(assigned));

  db.prepare(`
    INSERT INTO program_days (id, program_id, day_label, focus, sort_order)
    VALUES (?, ?, ?, ?, 0)
  `).run(dayId, programId, d.firstDayLabel.trim(), "Custom Focus");

  if (d.clientId) {
    db.prepare("UPDATE clients SET program_id = ? WHERE id = ?").run(programId, d.clientId);
  }

  res.status(201).json({
    programId,
    dayId,
    programs: getAllPrograms(undefined, coachId),
    clients: getAllClients(undefined, coachId),
  });
});

// POST /api/programs/:programId/clone — Premium feature: Fork an existing plan into an isolated custom copy for one client
programsRouter.post("/:programId/clone", (req, res) => {
  const coachId = req.user!.userId;
  const billing = getCoachPlanAndUsage(coachId);
  if (!billing.premiumUnlocked) {
    res.status(402).json({
      code: "PREMIUM_REQUIRED",
      feature: "Custom Per-Client Plans",
      currentPlan: billing.plan,
      error: "Custom per-client plan copies are a Premium feature. Upgrade to Pro (₹250/mo) or Scale (₹500/mo) to unlock.",
    });
    return;
  }

  const { programId } = req.params;
  const parsed = cloneProgramSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "clientId is required to clone a plan" });
    return;
  }

  const source = getAllPrograms(undefined, coachId).find((p) => p.id === programId);
  if (!source) {
    res.status(404).json({ error: "Source program not found" });
    return;
  }

  const client = getClientById(parsed.data.clientId);
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }

  const now = Date.now();
  const newProgramId = `prog-custom-${now}`;
  const firstName = String(client.name).split(" ")[0];
  const customTitle = parsed.data.title?.trim() || `${firstName}'s Plan (${source.title})`;

  db.prepare(`
    INSERT INTO programs (id, coach_id, niche, title, duration_weeks, level, assigned_client_ids_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    newProgramId,
    coachId,
    String(source.niche),
    customTitle,
    Number(source.durationWeeks),
    "Personal",
    JSON.stringify([client.id])
  );

  const insertDay = db.prepare(`
    INSERT INTO program_days (id, program_id, day_label, focus, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `);
  const insertTask = db.prepare(`
    INSERT INTO program_tasks (
      id, day_id, name, category, sets, reps_or_duration, rest_seconds,
      rpe_target, video_url, cue, meta_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const dayIdMap: Record<string, string> = {};
  const taskIdMap: Record<string, string> = {};

  source.days.forEach((day, dIdx) => {
    const newDayId = `day-${now}-${dIdx}`;
    dayIdMap[String(day.id)] = newDayId;
    insertDay.run(newDayId, newProgramId, String(day.dayLabel), String(day.focus), dIdx);

    day.tasks.forEach((task, tIdx) => {
      const newTaskId = `task-${now}-${dIdx}-${tIdx}`;
      taskIdMap[String(task.id)] = newTaskId;
      insertTask.run(
        newTaskId,
        newDayId,
        String(task.name),
        String(task.category),
        Number(task.sets),
        String(task.repsOrDuration),
        Number(task.restSeconds),
        task.rpeTarget ? String(task.rpeTarget) : null,
        String(task.videoUrl || ""),
        String(task.cue || ""),
        JSON.stringify(task.meta ?? {}),
        tIdx
      );
    });
  });

  // Reassign only this client to the new personal copy
  db.prepare("UPDATE clients SET program_id = ? WHERE id = ?").run(newProgramId, client.id);

  res.status(201).json({
    programId: newProgramId,
    dayIdMap,
    taskIdMap,
    programs: getAllPrograms(undefined, coachId),
    clients: getAllClients(undefined, coachId),
  });
});

// POST /api/programs/:programId/days — Add a new Day / Module to a plan
programsRouter.post("/:programId/days", (req, res) => {
  const { programId } = req.params;
  const exists = db.prepare("SELECT id FROM programs WHERE id = ?").get(programId);
  if (!exists) {
    res.status(404).json({ error: "Program not found" });
    return;
  }

  const parsed = addDaySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Day label is required" });
    return;
  }

  const maxSort = db
    .prepare("SELECT COALESCE(MAX(sort_order), -1) as m FROM program_days WHERE program_id = ?")
    .get(programId) as { m: number };

  const dayId = `day-${Date.now()}`;
  db.prepare(`
    INSERT INTO program_days (id, program_id, day_label, focus, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `).run(dayId, programId, parsed.data.dayLabel.trim(), parsed.data.focus.trim(), maxSort.m + 1);

  res.status(201).json({ dayId, programs: getAllPrograms(undefined, req.user?.userId) });
});

programsRouter.post("/:programId/days/:dayId/tasks", (req, res) => {
  const { programId, dayId } = req.params;
  const day = db
    .prepare("SELECT id FROM program_days WHERE id = ? AND program_id = ?")
    .get(dayId, programId);
  if (!day) {
    res.status(404).json({ error: "Program day not found" });
    return;
  }

  const parsed = addTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid task payload", details: parsed.error.flatten() });
    return;
  }

  const maxSortRow = db
    .prepare("SELECT COALESCE(MAX(sort_order), -1) as max_sort FROM program_tasks WHERE day_id = ?")
    .get(dayId) as { max_sort: number };

  const id = `task-${Date.now()}`;
  const t = parsed.data;

  db.prepare(`
    INSERT INTO program_tasks (
      id, day_id, name, category, sets, reps_or_duration, rest_seconds,
      rpe_target, video_url, cue, meta_json, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    dayId,
    t.name.trim(),
    t.category.trim(),
    t.sets,
    t.repsOrDuration.trim(),
    t.restSeconds,
    t.rpeTarget ?? null,
    t.videoUrl.trim(),
    t.cue.trim(),
    JSON.stringify(t.meta ?? {}),
    maxSortRow.max_sort + 1
  );

  res.status(201).json({ taskId: id, programs: getAllPrograms(undefined, req.user?.userId) });
});

// PATCH /api/programs/:programId/days/:dayId/tasks/:taskId — Inline edit any task fields
programsRouter.patch("/:programId/days/:dayId/tasks/:taskId", (req, res) => {
  const { dayId, taskId } = req.params;
  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid task update payload", details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const info = db
    .prepare(`
      UPDATE program_tasks
      SET name = COALESCE(?, name),
          category = COALESCE(?, category),
          sets = COALESCE(?, sets),
          reps_or_duration = COALESCE(?, reps_or_duration),
          rest_seconds = COALESCE(?, rest_seconds),
          rpe_target = COALESCE(?, rpe_target),
          video_url = COALESCE(?, video_url),
          cue = COALESCE(?, cue)
      WHERE id = ? AND day_id = ?
    `)
    .run(
      d.name?.trim() ?? null,
      d.category?.trim() ?? null,
      d.sets ?? null,
      d.repsOrDuration?.trim() ?? null,
      d.restSeconds ?? null,
      d.rpeTarget ?? null,
      d.videoUrl !== undefined ? d.videoUrl.trim() : null,
      d.cue !== undefined ? d.cue.trim() : null,
      taskId,
      dayId
    );

  if (info.changes === 0) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json({ programs: getAllPrograms(undefined, req.user?.userId) });
});

programsRouter.patch("/:programId/days/:dayId/tasks/:taskId/swap", (req, res) => {
  const { dayId, taskId } = req.params;
  const parsed = swapTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid swap payload", details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const info = db
    .prepare(
      `UPDATE program_tasks
       SET name = ?, category = ?, video_url = ?, cue = ?
       WHERE id = ? AND day_id = ?`
    )
    .run(d.name.trim(), d.category.trim(), d.videoUrl.trim(), d.cue.trim(), taskId, dayId);

  if (info.changes === 0) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json({ programs: getAllPrograms(undefined, req.user?.userId) });
});

programsRouter.delete("/:programId/days/:dayId/tasks/:taskId", (req, res) => {
  const { dayId, taskId } = req.params;
  const info = db
    .prepare("DELETE FROM program_tasks WHERE id = ? AND day_id = ?")
    .run(taskId, dayId);

  if (info.changes === 0) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  res.json({ deleted: true, programs: getAllPrograms(undefined, req.user?.userId) });
});
