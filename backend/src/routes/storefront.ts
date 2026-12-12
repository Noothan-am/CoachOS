import { Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import { getAllPackages } from "../db/queries.js";
import { provisionClientInDb } from "./clients.js";

export const storefrontRouter = Router();

const checkoutSchema = z.object({
  packageId: z.string().optional(),
  niche: z.enum(["fitness", "career", "tutor"]).default("fitness"),
  name: z.string().min(1),
  email: z.string().email(),
  goal: z.string().min(1),
  tier: z.enum(["1:1 Elite", "Hybrid Cohort", "Starter"]).default("1:1 Elite"),
  monthlyFee: z.coerce.number().min(0).default(149),
  injuriesOrConstraints: z.string().optional().default("None reported"),
  equipmentOrTools: z.string().optional().default("Standard setup"),
  waiverSigned: z.boolean().refine((v) => v === true, "Waiver must be signed"),
  provider: z.enum(["stripe_mock", "razorpay_mock"]).default("stripe_mock"),
  password: z.string().min(4).optional(),
});

storefrontRouter.get("/info", (_req, res) => {
  const coach = db
    .prepare("SELECT id, name, handle, bio, niche FROM users WHERE role = 'coach' ORDER BY rowid ASC LIMIT 1")
    .get() as Record<string, unknown> | undefined;

  res.json({
    coach: coach
      ? {
          id: String(coach.id),
          name: String(coach.name),
          handle: String(coach.handle),
          bio: String(coach.bio || "Personal coaching & structured progress tracking."),
          niche: String(coach.niche || "fitness"),
        }
      : null,
    packages: getAllPackages(),
  });
});

storefrontRouter.get("/packages", (req, res) => {
  const niche = typeof req.query.niche === "string" ? req.query.niche : undefined;
  res.json({ packages: getAllPackages(niche) });
});

storefrontRouter.post("/checkout", (req, res) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid checkout data", details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const existing = db
    .prepare("SELECT id FROM clients WHERE LOWER(email) = ?")
    .get(d.email.trim().toLowerCase());
  if (existing) {
    res.status(409).json({ error: "An application or account with this email already exists." });
    return;
  }

  const coach = db
    .prepare("SELECT id FROM users WHERE role = 'coach' ORDER BY rowid ASC LIMIT 1")
    .get() as { id: string } | undefined;

  const client = provisionClientInDb(
    {
      coachId: coach?.id ?? "",
      niche: d.niche,
      name: d.name,
      email: d.email,
      goal: d.goal,
      tier: d.tier,
      monthlyFee: d.monthlyFee,
      injuriesOrConstraints: d.injuriesOrConstraints,
      equipmentOrTools: d.equipmentOrTools,
      notes: `Applied via public sign-up page — awaiting coach onboarding approval.`,
      password: d.password,
      onboarded: false,
    },
    `Application submitted (${d.tier}). Account is pending coach onboarding before portal access unlocks.`
  );

  const subId = `sub-${Date.now()}`;
  db.prepare(`
    INSERT INTO subscriptions (id, client_id, package_id, tier, amount_monthly, provider, status, waiver_signed)
    VALUES (?, ?, ?, ?, ?, ?, 'active', 1)
  `).run(subId, client.id, d.packageId ?? null, d.tier, d.monthlyFee, d.provider);

  if (d.packageId) {
    db.prepare(
      "UPDATE packages SET spots_left = MAX(0, spots_left - 1) WHERE id = ?"
    ).run(d.packageId);
  }

  res.status(201).json({
    subscriptionId: subId,
    client,
  });
});
