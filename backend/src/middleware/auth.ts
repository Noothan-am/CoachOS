import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { db } from "../db/database.js";

export interface AuthPayload {
  userId: string;
  email: string;
  role: "coach" | "client";
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export function signAuthToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "7d" });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
    if (payload.role === "client") {
      const row = db
        .prepare("SELECT onboarded FROM clients WHERE id = ?")
        .get(payload.userId) as { onboarded: number } | undefined;
      if (!row || !row.onboarded) {
        res.status(403).json({
          code: "NOT_ONBOARDED",
          error: "Access blocked. Your coach has not onboarded your account yet.",
        });
        return;
      }
    }
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session. Please sign in again." });
  }
}

export function requireCoachAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Coach login required." });
    return;
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
    if (payload.role !== "coach") {
      res.status(403).json({
        code: "FORBIDDEN_ROLE",
        error: "Access denied. Clients cannot view or access Coach pages.",
      });
      return;
    }
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired coach session." });
  }
}

export function requireClientAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Client login required." });
    return;
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
    if (payload.role !== "client") {
      res.status(403).json({
        code: "FORBIDDEN_ROLE",
        error: "Access denied. Coaches cannot access the Client portal.",
      });
      return;
    }
    // Live SQLite check: client can ONLY access while onboarded by coach!
    const row = db
      .prepare("SELECT onboarded FROM clients WHERE id = ?")
      .get(payload.userId) as { onboarded: number } | undefined;
    if (!row || !row.onboarded) {
      res.status(403).json({
        code: "NOT_ONBOARDED",
        error: "Access blocked. Only clients onboarded by their coach can access this portal.",
      });
      return;
    }
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired client session." });
  }
}
