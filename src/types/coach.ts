export type NicheId = "fitness" | "career" | "tutor";

export type HealthStatus = "on_track" | "slipping" | "at_risk";

export type PlanTier = "1:1 Elite" | "Hybrid Cohort" | "Starter";

export interface NicheTerminology {
  id: NicheId;
  name: string;
  tagline: string;
  creatorName: string;
  creatorHandle: string;
  creatorBio: string;
  programLabel: string;
  taskLabel: string;
  primaryMetricName: string;
  primaryMetricUnit: string;
  secondaryMetricName: string;
  secondaryMetricUnit: string;
  habitDefaults: { id: string; label: string; target: string }[];
  swapLibrary: { name: string; category: string; videoUrl: string; cue: string }[];
}

export interface MetricPoint {
  week: string;
  primary: number; // e.g., Weight (kg), Mock Score (%), Pipeline ($k)
  secondary: number; // e.g., Bench/Squat est 1RM (kg), Daily Study Hrs, Applications
  adherence: number; // 0 - 100
}

export interface DailyHabit {
  id: string;
  label: string;
  target: string;
  completed: boolean;
  streak: number;
}

export interface ClientProfile {
  id: string;
  niche: NicheId;
  name: string;
  email: string;
  avatarInitials: string;
  avatarColor: string;
  goal: string;
  tier: PlanTier;
  monthlyFee: number;
  status: HealthStatus;
  daysSinceActive: number;
  adherenceScore: number; // 0 - 100
  programId: string;
  joinedDate: string;
  nextBillingDate: string;
  injuriesOrConstraints: string;
  equipmentOrTools: string;
  notes: string;
  onboarded?: boolean;
  metricsHistory: MetricPoint[];
  habits: DailyHabit[];
}

export interface SetLog {
  setNumber: number;
  prevWeight: number;
  prevReps: number;
  weight: number;
  reps: number;
  rpe?: number;
  completed: boolean;
}

export interface ProgramTask {
  id: string;
  name: string;
  category: string;
  sets: number;
  repsOrDuration: string;
  restSeconds: number;
  rpeTarget?: string;
  videoUrl: string;
  cue: string;
  // Flexible JSONB-style metadata for non-fitness niches
  meta?: Record<string, string | number>;
}

export interface ProgramDay {
  id: string;
  dayLabel: string; // e.g. "Day 1 — Push (Hypertrophy)"
  focus: string;
  tasks: ProgramTask[];
}

export interface CoachingProgram {
  id: string;
  niche: NicheId;
  title: string;
  durationWeeks: number;
  level: string;
  assignedClientIds: string[];
  days: ProgramDay[];
}

export interface CheckInSubmission {
  id: string;
  clientId: string;
  niche: NicheId;
  weekLabel: string;
  submittedAt: string;
  status: "pending" | "reviewed";
  primaryMetricValue: number;
  primaryMetricDelta: number;
  workoutsOrTasksCompleted: number;
  workoutsOrTasksPlanned: number;
  sleepOrFocusScore: number; // 1-10
  energyOrConfidenceScore: number; // 1-10
  adherencePercent: number;
  wins: string;
  struggles: string;
  photos: {
    beforeLabel: string;
    beforeStat: string;
    currentLabel: string;
    currentStat: string;
  };
  coachFeedback?: {
    text: string;
    mediaType?: "voice" | "video";
    mediaDurationSec?: number;
    sentAt: string;
  };
}

export interface ChatMessage {
  id: string;
  clientId: string;
  sender: "coach" | "client" | "system";
  text: string;
  timestamp: string;
  attachmentLabel?: string;
  attachmentUrl?: string;
}

export interface StorefrontPackage {
  id: string;
  niche: NicheId;
  name: string;
  tier: PlanTier;
  priceMonthly: number;
  billingCycle: string;
  spotsLeft: number;
  badge?: string;
  description: string;
  features: string[];
}

export interface OfficeHoursConfig {
  enabled: boolean;
  days: string;
  startTime: string;
  endTime: string;
  autoReplyMessage: string;
}
