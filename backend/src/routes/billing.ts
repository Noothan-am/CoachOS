import crypto from "node:crypto";
import { Request, Router } from "express";
import { z } from "zod";
import { db } from "../db/database.js";
import { env } from "../config/env.js";
import { COACH_PLANS, CoachPlanId, getPlanConfig } from "../config/plans.js";
import { requireCoachAuth } from "../middleware/auth.js";

export const billingRouter = Router();

export interface CoachPaymentRecord {
  id: string;
  plan: CoachPlanId;
  amountInr: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  status: string;
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
}

function isRazorpayConfigured(): boolean {
  return Boolean(env.razorpayKeyId && env.razorpayKeySecret);
}

function getRazorpayMode(): "live" | "test" | "unconfigured" {
  if (!isRazorpayConfigured()) return "unconfigured";
  return env.razorpayKeyId.startsWith("rzp_live_") ? "live" : "test";
}

function timingSafeHexEqual(expectedHex: string, receivedHex: string): boolean {
  if (!expectedHex || !receivedHex || expectedHex.length !== receivedHex.length) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(expectedHex, "utf8"),
    Buffer.from(receivedHex, "utf8")
  );
}

export function getCoachPayments(coachId: string): CoachPaymentRecord[] {
  const rows = db
    .prepare(
      `SELECT id, plan, amount_inr, currency, razorpay_order_id, razorpay_payment_id,
              status, failure_reason, created_at, paid_at
       FROM coach_payments
       WHERE coach_id = ?
       ORDER BY created_at DESC
       LIMIT 20`
    )
    .all(coachId) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    plan: String(r.plan) as CoachPlanId,
    amountInr: Number(r.amount_inr),
    currency: String(r.currency),
    razorpayOrderId: String(r.razorpay_order_id),
    razorpayPaymentId: r.razorpay_payment_id ? String(r.razorpay_payment_id) : null,
    status: String(r.status),
    failureReason: r.failure_reason ? String(r.failure_reason) : null,
    createdAt: String(r.created_at),
    paidAt: r.paid_at ? String(r.paid_at) : null,
  }));
}

export function getCoachPlanAndUsage(coachId: string) {
  const userRow = db
    .prepare("SELECT id, name, email, plan FROM users WHERE id = ?")
    .get(coachId) as { id: string; name: string; email: string; plan: string } | undefined;

  const planConfig = getPlanConfig(userRow?.plan);
  const countRow = db
    .prepare(
      `SELECT COUNT(*) as cnt FROM clients
       WHERE (coach_id = ? OR coach_id = '') AND onboarded = 1`
    )
    .get(coachId) as { cnt: number };

  return {
    plan: planConfig.id as CoachPlanId,
    planInfo: planConfig,
    activeClientCount: countRow.cnt,
    maxClients: planConfig.maxClients,
    premiumUnlocked: planConfig.premiumFeatures,
    razorpayConfigured: isRazorpayConfigured(),
    razorpayMode: getRazorpayMode(),
    plans: Object.values(COACH_PLANS),
    payments: getCoachPayments(coachId),
  };
}

/**
 * POST /api/billing/razorpay/webhook
 * Server-to-server Razorpay webhook (no coach JWT; verified with RAZORPAY_WEBHOOK_SECRET).
 */
billingRouter.post("/razorpay/webhook", (req, res) => {
  if (!env.razorpayWebhookSecret) {
    res.status(503).json({ error: "Razorpay webhook secret not configured." });
    return;
  }

  const signature = String(req.headers["x-razorpay-signature"] ?? "");
  const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
  if (!signature || !rawBody) {
    res.status(400).json({ error: "Missing Razorpay webhook signature or payload." });
    return;
  }

  const expected = crypto
    .createHmac("sha256", env.razorpayWebhookSecret)
    .update(rawBody)
    .digest("hex");

  if (!timingSafeHexEqual(expected, signature)) {
    res.status(400).json({ error: "Invalid Razorpay webhook signature." });
    return;
  }

  const event = String(req.body?.event ?? "");
  if (event === "payment.captured" || event === "order.paid") {
    const paymentEntity = req.body?.payload?.payment?.entity;
    const orderEntity = req.body?.payload?.order?.entity;
    const orderId = String(paymentEntity?.order_id ?? orderEntity?.id ?? "");
    const paymentId = String(paymentEntity?.id ?? "");

    if (orderId) {
      const paymentRow = db
        .prepare("SELECT coach_id, plan, status FROM coach_payments WHERE razorpay_order_id = ?")
        .get(orderId) as { coach_id: string; plan: string; status: string } | undefined;

      if (paymentRow && paymentRow.status !== "paid") {
        db.prepare(
          `UPDATE coach_payments
           SET status = 'paid', razorpay_payment_id = COALESCE(?, razorpay_payment_id), paid_at = datetime('now')
           WHERE razorpay_order_id = ?`
        ).run(paymentId || null, orderId);

        db.prepare("UPDATE users SET plan = ? WHERE id = ?").run(
          paymentRow.plan,
          paymentRow.coach_id
        );
      }
    }
  }

  res.json({ received: true });
});

// All remaining billing endpoints require an authenticated Coach
billingRouter.use(requireCoachAuth);

// GET /api/billing/status
billingRouter.get("/status", (req, res) => {
  res.json(getCoachPlanAndUsage(req.user!.userId));
});

// POST /api/billing/downgrade — Only allows switching down to Freemium (no paid upgrades here!)
billingRouter.post("/downgrade", (req, res) => {
  const usage = getCoachPlanAndUsage(req.user!.userId);
  if (usage.activeClientCount > COACH_PLANS.free.maxClients) {
    res.status(400).json({
      error: `You currently have ${usage.activeClientCount} onboarded clients. Block or reduce active clients to ${COACH_PLANS.free.maxClients} or fewer before switching to Freemium.`,
    });
    return;
  }

  db.prepare("UPDATE users SET plan = 'free' WHERE id = ?").run(req.user!.userId);
  res.json({
    downgraded: true,
    ...getCoachPlanAndUsage(req.user!.userId),
  });
});

// POST /api/billing/upgrade — Strictly blocks unpaid upgrades to paid tiers!
billingRouter.post("/upgrade", (req, res) => {
  const parsed = z.object({ plan: z.enum(["free", "pro", "scale"]) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid plan." });
    return;
  }

  if (parsed.data.plan === "free") {
    const usage = getCoachPlanAndUsage(req.user!.userId);
    if (usage.activeClientCount > COACH_PLANS.free.maxClients) {
      res.status(400).json({
        error: `Reduce onboarded clients to ${COACH_PLANS.free.maxClients} or fewer before switching to Freemium.`,
      });
      return;
    }
    db.prepare("UPDATE users SET plan = 'free' WHERE id = ?").run(req.user!.userId);
    res.json({ upgraded: false, downgraded: true, ...getCoachPlanAndUsage(req.user!.userId) });
    return;
  }

  res.status(402).json({
    code: "PAYMENT_REQUIRED",
    error:
      "Paid plans (Pro ₹250/mo and Scale ₹500/mo) cannot be activated without completing Razorpay payment verification.",
  });
});

// POST /api/billing/razorpay/create-order — Creates an authoritative Razorpay Order on Razorpay API
billingRouter.post("/razorpay/create-order", async (req, res) => {
  const parsed = z
    .object({
      plan: z.enum(["pro", "scale"]),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Select either Pro (₹250/mo) or Scale (₹500/mo)." });
    return;
  }

  if (!isRazorpayConfigured()) {
    res.status(503).json({
      code: "RAZORPAY_NOT_CONFIGURED",
      error:
        "Razorpay API keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env and restart the backend server to accept payments.",
    });
    return;
  }

  const coachId = req.user!.userId;
  const userRow = db
    .prepare("SELECT id, name, email, plan FROM users WHERE id = ?")
    .get(coachId) as { id: string; name: string; email: string; plan: string } | undefined;

  if (!userRow) {
    res.status(404).json({ error: "Coach account not found." });
    return;
  }

  const targetPlan = COACH_PLANS[parsed.data.plan];
  if (userRow.plan === targetPlan.id) {
    res.status(400).json({ error: `Your account is already on the ${targetPlan.name} plan.` });
    return;
  }

  const amountPaise = targetPlan.priceInr * 100;
  const receipt = `coachos_${targetPlan.id}_${Date.now()}`.slice(0, 40);
  const authHeader = Buffer.from(
    `${env.razorpayKeyId}:${env.razorpayKeySecret}`,
    "utf8"
  ).toString("base64");

  try {
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt,
        notes: {
          coachId,
          coachEmail: userRow.email,
          plan: targetPlan.id,
          maxClients: String(targetPlan.maxClients),
        },
      }),
    });

    const rzpBody = (await rzpRes.json().catch(() => ({}))) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string; code?: string };
    };

    if (!rzpRes.ok || !rzpBody.id) {
      res.status(502).json({
        code: "RAZORPAY_ORDER_FAILED",
        error:
          rzpBody?.error?.description ||
          "Could not create Razorpay order. Verify your RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.",
      });
      return;
    }

    const paymentRowId = `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    db.prepare(
      `INSERT INTO coach_payments
         (id, coach_id, plan, amount_inr, amount_paise, currency, razorpay_order_id, status)
       VALUES (?, ?, ?, ?, ?, 'INR', ?, 'created')`
    ).run(
      paymentRowId,
      coachId,
      targetPlan.id,
      targetPlan.priceInr,
      amountPaise,
      rzpBody.id
    );

    res.status(201).json({
      orderId: rzpBody.id,
      amount: rzpBody.amount ?? amountPaise,
      amountInr: targetPlan.priceInr,
      currency: rzpBody.currency ?? "INR",
      keyId: env.razorpayKeyId,
      plan: targetPlan.id,
      planName: targetPlan.name,
      maxClients: targetPlan.maxClients,
      coach: {
        name: userRow.name,
        email: userRow.email,
      },
    });
  } catch (err) {
    res.status(502).json({
      code: "RAZORPAY_NETWORK_ERROR",
      error:
        err instanceof Error
          ? `Failed to reach Razorpay API: ${err.message}`
          : "Failed to reach Razorpay API.",
    });
  }
});

// POST /api/billing/razorpay/verify — Cryptographically verifies HMAC-SHA256 before activating paid plan
billingRouter.post("/razorpay/verify", (req, res) => {
  const parsed = z
    .object({
      razorpay_order_id: z.string().min(1),
      razorpay_payment_id: z.string().min(1),
      razorpay_signature: z.string().min(1),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Missing Razorpay payment verification fields." });
    return;
  }

  if (!isRazorpayConfigured()) {
    res.status(503).json({
      code: "RAZORPAY_NOT_CONFIGURED",
      error: "Razorpay keys are not configured on the server.",
    });
    return;
  }

  const coachId = req.user!.userId;
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  const paymentRow = db
    .prepare(
      `SELECT id, coach_id, plan, amount_inr, status
       FROM coach_payments
       WHERE razorpay_order_id = ? AND coach_id = ?`
    )
    .get(razorpay_order_id, coachId) as
    | { id: string; coach_id: string; plan: string; amount_inr: number; status: string }
    | undefined;

  if (!paymentRow) {
    res.status(404).json({ error: "Payment order not found for your account." });
    return;
  }

  const expectedSignature = crypto
    .createHmac("sha256", env.razorpayKeySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (!timingSafeHexEqual(expectedSignature, razorpay_signature)) {
    db.prepare(
      `UPDATE coach_payments
       SET status = 'failed', failure_reason = 'Signature mismatch'
       WHERE id = ?`
    ).run(paymentRow.id);

    res.status(400).json({
      code: "INVALID_SIGNATURE",
      error: "Payment signature verification failed. Your plan was not modified.",
    });
    return;
  }

  // Verified genuine Razorpay payment — mark paid & activate the paid plan
  db.prepare(
    `UPDATE coach_payments
     SET status = 'paid',
         razorpay_payment_id = ?,
         razorpay_signature = ?,
         failure_reason = NULL,
         paid_at = datetime('now')
     WHERE id = ?`
  ).run(razorpay_payment_id, razorpay_signature, paymentRow.id);

  db.prepare("UPDATE users SET plan = ? WHERE id = ?").run(paymentRow.plan, coachId);

  res.json({
    verified: true,
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    ...getCoachPlanAndUsage(coachId),
  });
});

// POST /api/billing/razorpay/cancel — Records abandoned or failed Razorpay checkout attempts
billingRouter.post("/razorpay/cancel", (req, res) => {
  const parsed = z
    .object({
      razorpay_order_id: z.string().min(1),
      reason: z.string().optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: "Order ID required." });
    return;
  }

  db.prepare(
    `UPDATE coach_payments
     SET status = ?, failure_reason = ?
     WHERE razorpay_order_id = ? AND coach_id = ? AND status = 'created'`
  ).run(
    parsed.data.reason ? "failed" : "cancelled",
    parsed.data.reason ?? "Checkout closed before payment completion",
    parsed.data.razorpay_order_id,
    req.user!.userId
  );

  res.json(getCoachPlanAndUsage(req.user!.userId));
});
