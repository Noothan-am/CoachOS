import { Router } from "express";
import multer from "multer";
import path from "node:path";
import { env } from "../config/env.js";
import { getCoachPlanAndUsage } from "./billing.js";

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, env.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 10);
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40);
    cb(null, `${Date.now()}_${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB max for form-check videos, photos, voice notes
  },
});

export const uploadsRouter = Router();

uploadsRouter.post("/", (req, res, next) => {
  if (req.user?.role === "coach" && !getCoachPlanAndUsage(req.user.userId).premiumUnlocked) {
    res.status(402).json({
      code: "PREMIUM_REQUIRED",
      feature: "Photo & Video Attachments",
      error: "Sending media attachments is a Premium feature. Upgrade to Pro (₹250/mo) or Scale (₹500/mo).",
    });
    return;
  }
  next();
}, upload.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded (expected field 'file')" });
    return;
  }

  const publicUrl = `/uploads/${req.file.filename}`;
  res.status(201).json({
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    url: publicUrl,
  });
});
