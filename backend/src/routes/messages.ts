import { Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import { getAllMessages, getOfficeHours } from "../db/queries.js";

export const messagesRouter = Router();

const sendMsgSchema = z.object({
  sender: z.enum(["coach", "client"]),
  text: z.string().optional().default(""),
  attachmentLabel: z.string().optional(),
  attachmentUrl: z.string().optional(),
});

function isOutsideOfficeHours(startTime: string, endTime: string): boolean {
  const now = new Date();
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const startMins = (sh || 9) * 60 + (sm || 0);
  const endMins = (eh || 18) * 60 + (em || 0);
  return currentMins < startMins || currentMins > endMins;
}

messagesRouter.get("/", (req, res) => {
  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : undefined;
  res.json({ messages: getAllMessages(clientId) });
});

messagesRouter.post("/:clientId", (req, res) => {
  const { clientId } = req.params;
  const parsed = sendMsgSchema.safeParse(req.body);
  if (!parsed.success || (!parsed.data.text.trim() && !parsed.data.attachmentUrl)) {
    res.status(400).json({ error: "Please enter a message or attach a file." });
    return;
  }

  const clientExists = db.prepare("SELECT id FROM clients WHERE id = ?").get(clientId);
  if (!clientExists) {
    res.status(404).json({ error: "Client not found" });
    return;
  }

  const msgId = `m-${Date.now()}`;
  db.prepare(`
    INSERT INTO messages (id, client_id, sender, text, timestamp_label, attachment_label, attachment_url)
    VALUES (?, ?, ?, ?, 'Just now', ?, ?)
  `).run(
    msgId,
    clientId,
    parsed.data.sender,
    parsed.data.text.trim(),
    parsed.data.attachmentLabel ?? null,
    parsed.data.attachmentUrl ?? null
  );

  // Server-side Bounded Office Hours auto-responder when client messages after hours
  if (parsed.data.sender === "client") {
    db.prepare("UPDATE clients SET days_since_active = 0 WHERE id = ?").run(clientId);
    const hours = getOfficeHours();
    if (hours.enabled && isOutsideOfficeHours(hours.startTime, hours.endTime)) {
      db.prepare(`
        INSERT INTO messages (id, client_id, sender, text, timestamp_label)
        VALUES (?, ?, 'system', ?, 'Just now')
      `).run(
        `m-auto-${Date.now() + 1}`,
        clientId,
        `Office Hours Auto-Reply sent: "${hours.autoReplyMessage}"`
      );
    }
  }

  res.status(201).json({ messageId: msgId, messages: getAllMessages() });
});
