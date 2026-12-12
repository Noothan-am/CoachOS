import { db, initSchema } from "./database.js";

/**
 * Wipes all application tables cleanly so the workspace starts completely fresh with zero test data.
 */
export function clearAllDatabaseTables() {
  initSchema();
  db.exec(`
    DELETE FROM coach_payments;
    DELETE FROM food_logs;
    DELETE FROM nutrition_targets;
    DELETE FROM subscriptions;
    DELETE FROM workout_logs;
    DELETE FROM messages;
    DELETE FROM check_ins;
    DELETE FROM client_habits;
    DELETE FROM client_metrics;
    DELETE FROM clients;
    DELETE FROM program_tasks;
    DELETE FROM program_days;
    DELETE FROM programs;
    DELETE FROM packages;
    DELETE FROM users;
  `);
}
