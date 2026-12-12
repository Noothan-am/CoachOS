import { db } from "./database.js";

export function getOfficeHours() {
  const row = db
    .prepare("SELECT value_json FROM app_settings WHERE key = 'office_hours'")
    .get() as { value_json: string } | undefined;

  if (!row) {
    return {
      enabled: true,
      days: "Mon – Fri",
      startTime: "09:00",
      endTime: "18:00",
      autoReplyMessage:
        "Got your message! I review check-ins every morning and answer chats during office hours.",
    };
  }
  return JSON.parse(row.value_json);
}

export function formatClientRow(row: Record<string, unknown>) {
  const clientId = String(row.id);

  const metricsRows = db
    .prepare(
      `SELECT week_label, primary_val, secondary_val, adherence
       FROM client_metrics WHERE client_id = ? ORDER BY id ASC`
    )
    .all(clientId) as Record<string, unknown>[];

  const habitRows = db
    .prepare(
      `SELECT id, label, target, completed, streak
       FROM client_habits WHERE client_id = ?`
    )
    .all(clientId) as Record<string, unknown>[];

  return {
    id: clientId,
    niche: row.niche,
    name: row.name,
    email: row.email,
    avatarInitials: row.avatar_initials,
    avatarColor: row.avatar_color,
    goal: row.goal,
    tier: row.tier,
    monthlyFee: row.monthly_fee,
    status: row.status,
    daysSinceActive: row.days_since_active,
    adherenceScore: row.adherence_score,
    programId: row.program_id,
    joinedDate: row.joined_date,
    nextBillingDate: row.next_billing_date,
    injuriesOrConstraints: row.injuries_or_constraints,
    equipmentOrTools: row.equipment_or_tools,
    notes: row.notes,
    onboarded: row.onboarded !== undefined ? Boolean(row.onboarded) : true,
    metricsHistory: metricsRows.map((m) => ({
      week: m.week_label,
      primary: m.primary_val,
      secondary: m.secondary_val,
      adherence: m.adherence,
    })),
    habits: habitRows.map((h) => ({
      id: h.id,
      label: h.label,
      target: h.target,
      completed: Boolean(h.completed),
      streak: h.streak,
    })),
  };
}

export function getAllClients(niche?: string, coachId?: string) {
  let rows: Record<string, unknown>[];
  if (coachId && niche) {
    rows = db
      .prepare(
        "SELECT * FROM clients WHERE (coach_id = ? OR coach_id = '') AND niche = ? ORDER BY created_at DESC, rowid ASC"
      )
      .all(coachId, niche) as Record<string, unknown>[];
  } else if (coachId) {
    rows = db
      .prepare(
        "SELECT * FROM clients WHERE (coach_id = ? OR coach_id = '') ORDER BY created_at DESC, rowid ASC"
      )
      .all(coachId) as Record<string, unknown>[];
  } else if (niche) {
    rows = db
      .prepare("SELECT * FROM clients WHERE niche = ? ORDER BY created_at DESC, rowid ASC")
      .all(niche) as Record<string, unknown>[];
  } else {
    rows = db
      .prepare("SELECT * FROM clients ORDER BY created_at DESC, rowid ASC")
      .all() as Record<string, unknown>[];
  }

  return rows.map(formatClientRow);
}

export function getClientById(id: string) {
  const row = db.prepare("SELECT * FROM clients WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? formatClientRow(row) : null;
}

export function getAllPrograms(niche?: string, coachId?: string) {
  let progRows: Record<string, unknown>[];
  if (coachId && niche) {
    progRows = db
      .prepare("SELECT * FROM programs WHERE (coach_id = ? OR coach_id = '') AND niche = ?")
      .all(coachId, niche) as Record<string, unknown>[];
  } else if (coachId) {
    progRows = db
      .prepare("SELECT * FROM programs WHERE (coach_id = ? OR coach_id = '')")
      .all(coachId) as Record<string, unknown>[];
  } else if (niche) {
    progRows = db
      .prepare("SELECT * FROM programs WHERE niche = ?")
      .all(niche) as Record<string, unknown>[];
  } else {
    progRows = db.prepare("SELECT * FROM programs").all() as Record<string, unknown>[];
  }

  const daysStmt = db.prepare(
    "SELECT * FROM program_days WHERE program_id = ? ORDER BY sort_order ASC"
  );
  const tasksStmt = db.prepare(
    "SELECT * FROM program_tasks WHERE day_id = ? ORDER BY sort_order ASC"
  );

  return progRows.map((p) => {
    const days = (daysStmt.all(String(p.id)) as Record<string, unknown>[]).map((d) => {
      const tasks = (tasksStmt.all(String(d.id)) as Record<string, unknown>[]).map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category,
        sets: t.sets,
        repsOrDuration: t.reps_or_duration,
        restSeconds: t.rest_seconds,
        rpeTarget: t.rpe_target ?? undefined,
        videoUrl: t.video_url,
        cue: t.cue,
        meta: JSON.parse(String(t.meta_json || "{}")),
      }));
      return {
        id: d.id,
        dayLabel: d.day_label,
        focus: d.focus,
        tasks,
      };
    });

    return {
      id: p.id,
      niche: p.niche,
      title: p.title,
      durationWeeks: p.duration_weeks,
      level: p.level,
      assignedClientIds: JSON.parse(String(p.assigned_client_ids_json || "[]")),
      days,
    };
  });
}

export function getAllCheckIns(niche?: string) {
  const rows = niche
    ? (db
        .prepare("SELECT * FROM check_ins WHERE niche = ? ORDER BY created_at DESC, rowid ASC")
        .all(niche) as Record<string, unknown>[])
    : (db
        .prepare("SELECT * FROM check_ins ORDER BY created_at DESC, rowid ASC")
        .all() as Record<string, unknown>[]);

  return rows.map((r) => ({
    id: r.id,
    clientId: r.client_id,
    niche: r.niche,
    weekLabel: r.week_label,
    submittedAt: r.submitted_at,
    status: r.status,
    primaryMetricValue: r.primary_metric_value,
    primaryMetricDelta: r.primary_metric_delta,
    workoutsOrTasksCompleted: r.workouts_completed,
    workoutsOrTasksPlanned: r.workouts_planned,
    sleepOrFocusScore: r.sleep_or_focus_score,
    energyOrConfidenceScore: r.energy_or_confidence_score,
    adherencePercent: r.adherence_percent,
    wins: r.wins,
    struggles: r.struggles,
    photos: JSON.parse(String(r.photos_json || "{}")),
    coachFeedback: r.feedback_json ? JSON.parse(String(r.feedback_json)) : undefined,
  }));
}

export function getAllMessages(clientId?: string) {
  const rows = clientId
    ? (db
        .prepare("SELECT * FROM messages WHERE client_id = ? ORDER BY rowid ASC")
        .all(clientId) as Record<string, unknown>[])
    : (db
        .prepare("SELECT * FROM messages ORDER BY rowid ASC")
        .all() as Record<string, unknown>[]);

  return rows.map((m) => ({
    id: m.id,
    clientId: m.client_id,
    sender: m.sender,
    text: m.text,
    timestamp: m.timestamp_label,
    attachmentLabel: m.attachment_label ?? undefined,
    attachmentUrl: m.attachment_url ?? undefined,
  }));
}

export function getAllPackages(niche?: string) {
  const rows = niche
    ? (db.prepare("SELECT * FROM packages WHERE niche = ?").all(niche) as Record<string, unknown>[])
    : (db.prepare("SELECT * FROM packages").all() as Record<string, unknown>[]);

  return rows.map((p) => ({
    id: p.id,
    niche: p.niche,
    name: p.name,
    tier: p.tier,
    priceMonthly: p.price_monthly,
    billingCycle: p.billing_cycle,
    spotsLeft: p.spots_left,
    badge: p.badge ?? undefined,
    description: p.description,
    features: JSON.parse(String(p.features_json || "[]")),
  }));
}
