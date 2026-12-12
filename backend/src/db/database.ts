import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { env } from "../config/env.js";

// Ensure data & uploads directories exist
fs.mkdirSync(path.dirname(env.dbPath), { recursive: true });
fs.mkdirSync(env.uploadsDir, { recursive: true });

export const db = new DatabaseSync(env.dbPath);

// Enable WAL mode & foreign key integrity
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

const DEFAULT_OFFICE_HOURS = {
  enabled: true,
  days: "Mon – Fri",
  startTime: "09:00",
  endTime: "18:00",
  autoReplyMessage:
    "Got your message! I review check-ins every morning and reply during office hours.",
};

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'coach',
      niche TEXT NOT NULL DEFAULT 'fitness',
      handle TEXT NOT NULL DEFAULT '@coach',
      bio TEXT NOT NULL DEFAULT '',
      plan TEXT NOT NULL DEFAULT 'free',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      coach_id TEXT NOT NULL DEFAULT '',
      niche TEXT NOT NULL,
      title TEXT NOT NULL,
      duration_weeks INTEGER NOT NULL DEFAULT 8,
      level TEXT NOT NULL DEFAULT 'Custom',
      assigned_client_ids_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS program_days (
      id TEXT PRIMARY KEY,
      program_id TEXT NOT NULL,
      day_label TEXT NOT NULL,
      focus TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS program_tasks (
      id TEXT PRIMARY KEY,
      day_id TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Core',
      sets INTEGER NOT NULL DEFAULT 3,
      reps_or_duration TEXT NOT NULL DEFAULT '10 reps',
      rest_seconds INTEGER NOT NULL DEFAULT 60,
      rpe_target TEXT,
      video_url TEXT NOT NULL DEFAULT '',
      cue TEXT NOT NULL DEFAULT '',
      meta_json TEXT NOT NULL DEFAULT '{}',
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (day_id) REFERENCES program_days(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      coach_id TEXT NOT NULL DEFAULT '',
      niche TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      avatar_initials TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT 'bg-indigo-600',
      goal TEXT NOT NULL DEFAULT '',
      tier TEXT NOT NULL DEFAULT '1:1 Elite',
      monthly_fee INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'on_track',
      days_since_active INTEGER NOT NULL DEFAULT 0,
      adherence_score INTEGER NOT NULL DEFAULT 100,
      program_id TEXT NOT NULL DEFAULT '',
      joined_date TEXT NOT NULL,
      next_billing_date TEXT NOT NULL,
      injuries_or_constraints TEXT NOT NULL DEFAULT 'None reported',
      equipment_or_tools TEXT NOT NULL DEFAULT 'Standard setup',
      notes TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL DEFAULT '',
      onboarded INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS client_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id TEXT NOT NULL,
      week_label TEXT NOT NULL,
      primary_val REAL NOT NULL,
      secondary_val REAL NOT NULL,
      adherence INTEGER NOT NULL DEFAULT 100,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS client_habits (
      id TEXT NOT NULL,
      client_id TEXT NOT NULL,
      label TEXT NOT NULL,
      target TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (id, client_id),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS workout_logs (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      sets_json TEXT NOT NULL,
      form_clip_url TEXT,
      logged_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS check_ins (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      niche TEXT NOT NULL,
      week_label TEXT NOT NULL,
      submitted_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      primary_metric_value REAL NOT NULL,
      primary_metric_delta REAL NOT NULL DEFAULT 0,
      workouts_completed INTEGER NOT NULL DEFAULT 0,
      workouts_planned INTEGER NOT NULL DEFAULT 4,
      sleep_or_focus_score INTEGER NOT NULL DEFAULT 8,
      energy_or_confidence_score INTEGER NOT NULL DEFAULT 8,
      adherence_percent INTEGER NOT NULL DEFAULT 100,
      wins TEXT NOT NULL DEFAULT '',
      struggles TEXT NOT NULL DEFAULT '',
      photos_json TEXT NOT NULL DEFAULT '{}',
      feedback_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      text TEXT NOT NULL,
      timestamp_label TEXT NOT NULL,
      attachment_label TEXT,
      attachment_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS packages (
      id TEXT PRIMARY KEY,
      niche TEXT NOT NULL,
      name TEXT NOT NULL,
      tier TEXT NOT NULL,
      price_monthly INTEGER NOT NULL,
      billing_cycle TEXT NOT NULL,
      spots_left INTEGER NOT NULL DEFAULT 5,
      badge TEXT,
      description TEXT NOT NULL,
      features_json TEXT NOT NULL DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      package_id TEXT,
      tier TEXT NOT NULL,
      amount_monthly INTEGER NOT NULL,
      provider TEXT NOT NULL DEFAULT 'stripe_mock',
      status TEXT NOT NULL DEFAULT 'active',
      waiver_signed INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS nutrition_targets (
      client_id TEXT PRIMARY KEY,
      calories_target INTEGER NOT NULL DEFAULT 2000,
      protein_target INTEGER NOT NULL DEFAULT 140,
      carbs_target INTEGER NOT NULL DEFAULT 200,
      fat_target INTEGER NOT NULL DEFAULT 60,
      coach_note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS food_logs (
      id TEXT PRIMARY KEY,
      client_id TEXT NOT NULL,
      log_date TEXT NOT NULL,
      meal_type TEXT NOT NULL DEFAULT 'Lunch',
      food_name TEXT NOT NULL,
      calories INTEGER NOT NULL DEFAULT 0,
      protein INTEGER NOT NULL DEFAULT 0,
      carbs INTEGER NOT NULL DEFAULT 0,
      fat INTEGER NOT NULL DEFAULT 0,
      coach_feedback TEXT NOT NULL DEFAULT '',
      edited_by_coach INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS coach_payments (
      id TEXT PRIMARY KEY,
      coach_id TEXT NOT NULL,
      plan TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      razorpay_order_id TEXT NOT NULL UNIQUE,
      razorpay_payment_id TEXT,
      razorpay_signature TEXT,
      status TEXT NOT NULL DEFAULT 'created',
      failure_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      paid_at TEXT,
      FOREIGN KEY (coach_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migrations for any existing DB files
  const userCols = db.prepare("PRAGMA table_info(users)").all() as { name: string }[];
  if (!userCols.some((c) => c.name === "plan")) {
    db.exec("ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';");
  }
  const progCols = db.prepare("PRAGMA table_info(programs)").all() as { name: string }[];
  if (!progCols.some((c) => c.name === "coach_id")) {
    db.exec("ALTER TABLE programs ADD COLUMN coach_id TEXT NOT NULL DEFAULT '';");
  }
  const cols = db.prepare("PRAGMA table_info(clients)").all() as { name: string }[];
  if (!cols.some((c) => c.name === "password_hash")) {
    db.exec("ALTER TABLE clients ADD COLUMN password_hash TEXT NOT NULL DEFAULT '';");
  }
  if (!cols.some((c) => c.name === "onboarded")) {
    db.exec("ALTER TABLE clients ADD COLUMN onboarded INTEGER NOT NULL DEFAULT 1;");
  }
  if (!cols.some((c) => c.name === "coach_id")) {
    db.exec("ALTER TABLE clients ADD COLUMN coach_id TEXT NOT NULL DEFAULT '';");
  }

  // Ensure default office hours setting exists (non-demo app configuration)
  db.prepare(`
    INSERT OR IGNORE INTO app_settings (key, value_json)
    VALUES ('office_hours', ?)
  `).run(JSON.stringify(DEFAULT_OFFICE_HOURS));
}
