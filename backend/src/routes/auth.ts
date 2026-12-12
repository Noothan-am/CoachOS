import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "../db/database.js";
import { requireCoachAuth, signAuthToken } from "../middleware/auth.js";

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  niche: z.enum(["fitness", "career", "tutor"]).default("fitness"),
  handle: z.string().optional(),
  bio: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Public check so fresh installations know whether a coach account has been created yet
authRouter.get("/status", (_req, res) => {
  const row = db
    .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'coach'")
    .get() as { cnt: number };
  res.json({ hasCoach: row.cnt > 0 });
});

authRouter.post("/register", (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please enter a valid name, email, and 6+ char password." });
    return;
  }
  const { name, email, password, niche, handle, bio } = parsed.data;
  const normalizedEmail = email.toLowerCase().trim();

  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: "Email already registered. Please sign in." });
    return;
  }

  const id = `coach-${Date.now()}`;
  const passwordHash = bcrypt.hashSync(password, 10);
  const cleanHandle =
    handle?.trim() || `@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, role, niche, handle, bio, plan)
     VALUES (?, ?, ?, ?, 'coach', ?, ?, ?, 'free')`
  ).run(id, name.trim(), normalizedEmail, passwordHash, niche, cleanHandle, bio?.trim() ?? "");

  const token = signAuthToken({ userId: id, email: normalizedEmail, role: "coach" });
  res.status(201).json({
    token,
    user: {
      id,
      name: name.trim(),
      email: normalizedEmail,
      role: "coach",
      niche,
      handle: cleanHandle,
      bio: bio?.trim() ?? "",
      plan: "free",
    },
  });
});

authRouter.post("/login", (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid credentials format" });
    return;
  }
  const normalizedEmail = parsed.data.email.toLowerCase().trim();
  const user = db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(normalizedEmail) as Record<string, unknown> | undefined;

  if (!user || !bcrypt.compareSync(parsed.data.password, String(user.password_hash))) {
    res.status(401).json({ error: "Invalid email or password" });
    return;
  }

  const token = signAuthToken({
    userId: String(user.id),
    email: String(user.email),
    role: "coach",
  });

  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      niche: user.niche,
      handle: user.handle,
      bio: user.bio,
      plan: user.plan || "free",
    },
  });
});

authRouter.get("/me", requireCoachAuth, (req, res) => {
  const user = db
    .prepare("SELECT id, name, email, role, niche, handle, bio, plan FROM users WHERE id = ?")
    .get(req.user!.userId);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({ user });
});
