import dotenv from "dotenv";
import path from "node:path";

dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  jwtSecret: process.env.JWT_SECRET ?? "coachos-dev-secret-change-in-production",
  dbPath: path.resolve(process.cwd(), process.env.DB_PATH ?? "./data/coachos.db"),
  uploadsDir: path.resolve(process.cwd(), "./uploads"),
  razorpayKeyId: (process.env.RAZORPAY_KEY_ID ?? "").trim(),
  razorpayKeySecret: (process.env.RAZORPAY_KEY_SECRET ?? "").trim(),
  razorpayWebhookSecret: (process.env.RAZORPAY_WEBHOOK_SECRET ?? "").trim(),
};
