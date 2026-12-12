import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { initSchema } from "./db/database.js";
import { authRouter } from "./routes/auth.js";
import { clientsRouter } from "./routes/clients.js";
import { programsRouter } from "./routes/programs.js";
import { checkInsRouter } from "./routes/checkIns.js";
import { messagesRouter } from "./routes/messages.js";
import { storefrontRouter } from "./routes/storefront.js";
import { uploadsRouter } from "./routes/uploads.js";
import { clientAuthRouter, portalRouter } from "./routes/portal.js";
import { nutritionRouter } from "./routes/nutrition.js";
import { billingRouter } from "./routes/billing.js";
import { runInactivityScan, systemRouter } from "./routes/system.js";
import { requireAuth, requireCoachAuth } from "./middleware/auth.js";

// Initialize clean SQLite schema (zero test/demo data)
initSchema();

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(
  cors({
    origin: [env.corsOrigin, "http://127.0.0.1:3000"],
    credentials: true,
  })
);
app.use(morgan("dev"));
app.use(
  express.json({
    limit: "2mb",
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: Buffer }).rawBody = buf;
    },
  })
);

// Serve uploaded form-check clips, progress photos & voice/video replies
app.use("/uploads", express.static(env.uploadsDir));

// API Routes — Strict Role-Based Access Control (RBAC)
app.use("/api", systemRouter);
app.use("/api/auth", authRouter);
app.use("/api/storefront", storefrontRouter);
app.use("/api/client-auth", clientAuthRouter);

// Coach-only routes (Blocked for unauthenticated users AND Clients!)
app.use("/api/clients", requireCoachAuth, clientsRouter);
app.use("/api/programs", requireCoachAuth, programsRouter);
app.use("/api/check-ins", requireCoachAuth, checkInsRouter);
app.use("/api/messages", requireCoachAuth, messagesRouter);
app.use("/api/nutrition", requireCoachAuth, nutritionRouter);
app.use("/api/billing", billingRouter);

// Client-only routes (Blocked for unauthenticated users, Coaches, AND non-onboarded Clients!)
app.use("/api/portal", portalRouter);

// Authenticated file uploads (Coach OR Onboarded Client only)
app.use("/api/uploads", requireAuth, uploadsRouter);

// 404 Handler
app.use((_req, res) => {
  res.status(404).json({ error: "API route not found" });
});

// Global Error Handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[CoachOS API Error]", err);
  res.status(500).json({ error: err.message || "Internal server error" });
});

// Background Automated Inactivity Check (every 15 minutes)
setInterval(() => {
  const flagged = runInactivityScan();
  if (flagged > 0) {
    console.log(`[Inactivity Job] Flagged ${flagged} client(s) as At Risk.`);
  }
}, 15 * 60 * 1000);

app.listen(env.port, () => {
  console.log(`🚀 CoachOS Node.js API running on http://localhost:${env.port}`);
  console.log(`💾 SQLite DB persisted at ${env.dbPath}`);
});
