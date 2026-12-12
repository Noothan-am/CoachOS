import { Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import {
  getAllCheckIns,
  getAllClients,
  getAllMessages,
  getAllPackages,
  getAllPrograms,
  getOfficeHours,
} from "../db/queries.js";
import { requireCoachAuth } from "../middleware/auth.js";
import { getCoachPlanAndUsage } from "./billing.js";

export const systemRouter = Router();

const officeHoursSchema = z.object({
  enabled: z.boolean(),
  days: z.string().min(1),
  startTime: z.string().min(4),
  endTime: z.string().min(4),
  autoReplyMessage: z.string().min(1),
});

export function runInactivityScan() {
  const stale = db
    .prepare(
      `SELECT id, name, days_since_active FROM clients
       WHERE days_since_active >= 4 AND status != 'at_risk'`
    )
    .all() as { id: string; name: string; days_since_active: number }[];

  for (const c of stale) {
    db.prepare("UPDATE clients SET status = 'at_risk' WHERE id = ?").run(c.id);
    db.prepare(`
      INSERT INTO messages (id, client_id, sender, text, timestamp_label)
      VALUES (?, ?, 'system', ?, 'Just now')
    `).run(
      `m-risk-${Date.now()}-${c.id}`,
      c.id,
      `Auto-alert: ${c.name} has been inactive for ${c.days_since_active} days and was flagged At Risk.`
    );
  }
  return stale.length;
}

systemRouter.get("/health", (_req, res) => {
  const clientCount = (db.prepare("SELECT COUNT(*) as cnt FROM clients").get() as { cnt: number }).cnt;
  res.json({
    status: "ok",
    engine: "Node.js + Express + SQLite",
    clientsInDb: clientCount,
    timestamp: new Date().toISOString(),
  });
});

systemRouter.get("/bootstrap", requireCoachAuth, (req, res) => {
  const coachId = req.user!.userId;
  const coachClients = getAllClients(undefined, coachId);
  const clientIds = new Set(coachClients.map((c) => c.id));
  res.json({
    clients: coachClients,
    programs: getAllPrograms(undefined, coachId),
    checkIns: getAllCheckIns().filter((ci) => clientIds.has(String(ci.clientId))),
    messages: getAllMessages().filter((m) => clientIds.has(String(m.clientId))),
    packages: getAllPackages(),
    officeHours: getOfficeHours(),
    billing: getCoachPlanAndUsage(coachId),
  });
});

systemRouter.patch("/settings/office-hours", requireCoachAuth, (req, res) => {
  const parsed = officeHoursSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid office hours config", details: parsed.error.flatten() });
    return;
  }

  db.prepare(`
    INSERT INTO app_settings (key, value_json, updated_at)
    VALUES ('office_hours', ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')
  `).run(JSON.stringify(parsed.data));

  res.json({ officeHours: parsed.data });
});

systemRouter.post("/jobs/check-inactivity", requireCoachAuth, (_req, res) => {
  const flaggedCount = runInactivityScan();
  res.json({ flaggedCount, clients: getAllClients() });
});
