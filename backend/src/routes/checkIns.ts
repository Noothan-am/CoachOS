import { Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import { getAllCheckIns, getAllMessages, getClientById } from "../db/queries.js";

export const checkInsRouter = Router();

const createCheckInSchema = z.object({
  clientId: z.string().min(1),
  primaryMetricValue: z.coerce.number(),
  workoutsOrTasksCompleted: z.coerce.number().int().min(0).default(4),
  sleepOrFocusScore: z.coerce.number().int().min(1).max(10).default(8),
  energyOrConfidenceScore: z.coerce.number().int().min(1).max(10).default(8),
  wins: z.string().optional().default("Stayed consistent with daily habits."),
  struggles: z.string().optional().default("None this week."),
});

const reviewSchema = z.object({
  text: z.string().min(1),
  mediaType: z.enum(["voice", "video"]).optional(),
  mediaDurationSec: z.coerce.number().int().positive().optional(),
  mediaUrl: z.string().optional(),
});

checkInsRouter.get("/", (req, res) => {
  const niche = typeof req.query.niche === "string" ? req.query.niche : undefined;
  res.json({ checkIns: getAllCheckIns(niche) });
});

checkInsRouter.post("/", (req, res) => {
  const parsed = createCheckInSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid check-in payload", details: parsed.error.flatten() });
    return;
  }

  const input = parsed.data;
  const client = getClientById(input.clientId);
  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }

  const history = client.metricsHistory as { primary: number; secondary: number }[];
  const prevPrimary = history[history.length - 1]?.primary ?? input.primaryMetricValue;
  const firstPrimary = history[0]?.primary ?? prevPrimary;
  const prevSecondary = history[history.length - 1]?.secondary ?? 80;
  const delta = Number((input.primaryMetricValue - prevPrimary).toFixed(1));
  const weekNum = history.length + 1;
  const adherencePercent = Math.min(100, Math.round((input.workoutsOrTasksCompleted / 4) * 100));
  const checkInId = `chk-${Date.now()}`;

  const photos = {
    beforeLabel: "Week 1 Baseline",
    beforeStat: `${firstPrimary}`,
    currentLabel: `Week ${weekNum} (New)`,
    currentStat: `${input.primaryMetricValue}`,
  };

  db.prepare(`
    INSERT INTO check_ins (
      id, client_id, niche, week_label, submitted_at, status, primary_metric_value,
      primary_metric_delta, workouts_completed, workouts_planned, sleep_or_focus_score,
      energy_or_confidence_score, adherence_percent, wins, struggles, photos_json
    ) VALUES (?, ?, ?, ?, 'Just now', 'pending', ?, ?, ?, 4, ?, ?, ?, ?, ?, ?)
  `).run(
    checkInId,
    client.id,
    String(client.niche),
    `Week ${weekNum} Check-In`,
    input.primaryMetricValue,
    delta,
    input.workoutsOrTasksCompleted,
    input.sleepOrFocusScore,
    input.energyOrConfidenceScore,
    adherencePercent,
    input.wins.trim() || "Stayed consistent with daily habits.",
    input.struggles.trim() || "None this week.",
    JSON.stringify(photos)
  );

  db.prepare(`
    INSERT INTO client_metrics (client_id, week_label, primary_val, secondary_val, adherence)
    VALUES (?, ?, ?, ?, ?)
  `).run(client.id, `Wk ${weekNum}`, input.primaryMetricValue, prevSecondary + 2.5, adherencePercent);

  db.prepare(`
    UPDATE clients
    SET days_since_active = 0, status = 'on_track', adherence_score = ?
    WHERE id = ?
  `).run(adherencePercent, client.id);

  res.status(201).json({
    checkInId,
    checkIns: getAllCheckIns(),
    client: getClientById(client.id),
  });
});

checkInsRouter.post("/:id/review", (req, res) => {
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid review payload", details: parsed.error.flatten() });
    return;
  }

  const row = db
    .prepare("SELECT id, client_id, week_label FROM check_ins WHERE id = ?")
    .get(req.params.id) as { id: string; client_id: string; week_label: string } | undefined;

  if (!row) {
    res.status(404).json({ error: "Check-in not found" });
    return;
  }

  const feedback = {
    text: parsed.data.text.trim(),
    mediaType: parsed.data.mediaType,
    mediaDurationSec: parsed.data.mediaDurationSec,
    mediaUrl: parsed.data.mediaUrl,
    sentAt: "Just now",
  };

  db.prepare(
    "UPDATE check_ins SET status = 'reviewed', feedback_json = ? WHERE id = ?"
  ).run(JSON.stringify(feedback), row.id);

  const mediaTag =
    feedback.mediaType === "video"
      ? ` [Loom Video Reply · ${feedback.mediaDurationSec ?? 45}s]`
      : feedback.mediaType === "voice"
        ? ` [Voice Note · ${feedback.mediaDurationSec ?? 32}s]`
        : "";

  db.prepare(`
    INSERT INTO messages (id, client_id, sender, text, timestamp_label, attachment_url)
    VALUES (?, ?, 'coach', ?, 'Just now', ?)
  `).run(
    `m-chk-${Date.now()}`,
    row.client_id,
    `${row.week_label} Review:${mediaTag} ${feedback.text}`,
    feedback.mediaUrl ?? null
  );

  res.json({
    checkIns: getAllCheckIns(),
    messages: getAllMessages(),
  });
});
