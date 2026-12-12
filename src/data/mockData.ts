import {
  NicheId,
  NicheTerminology,
  OfficeHoursConfig,
} from "@/types/coach";

export const NICHE_PACKS: Record<NicheId, NicheTerminology> = {
  fitness: {
    id: "fitness",
    name: "Fitness Coaching",
    tagline: "Workouts, nutrition, form checks & weekly progress tracking",
    creatorName: "Coach",
    creatorHandle: "@coach",
    creatorBio: "Personal fitness coaching and structured progress tracking.",
    programLabel: "Workout Plan",
    taskLabel: "Exercise",
    primaryMetricName: "Body Weight",
    primaryMetricUnit: "kg",
    secondaryMetricName: "Strength Index",
    secondaryMetricUnit: "kg",
    habitDefaults: [
      { id: "h-steps", label: "Daily Steps", target: "10,000 steps" },
      { id: "h-protein", label: "Protein Target", target: "150g protein" },
      { id: "h-water", label: "Hydration", target: "3.5L water" },
      { id: "h-sleep", label: "Recovery Sleep", target: "7.5+ hrs" },
    ],
    swapLibrary: [
      {
        name: "Goblet Squat (Heels Elevated)",
        category: "Legs — Knee Friendly",
        videoUrl: "",
        cue: "Keep torso upright, controlled descent, drive knees gently forward.",
      },
      {
        name: "Bulgarian Split Squat",
        category: "Legs — Unilateral",
        videoUrl: "",
        cue: "Slight forward lean, control the bottom pause.",
      },
      {
        name: "Incline Dumbbell Press",
        category: "Push — Upper Chest",
        videoUrl: "",
        cue: "Set bench to 30°, tuck elbows at 45°, full control.",
      },
      {
        name: "Chest-Supported Machine Row",
        category: "Pull — Mid Back",
        videoUrl: "",
        cue: "Drive elbows toward hips, pause 1 second at peak contraction.",
      },
      {
        name: "Cable Lateral Raise",
        category: "Shoulders — Side Delt",
        videoUrl: "",
        cue: "Sweep outward cleanly rather than shrugging up.",
      },
    ],
  },
  career: {
    id: "career",
    name: "Career & Tech Mentoring",
    tagline: "Interview prep, resume sprints, mocks & career milestones",
    creatorName: "Mentor",
    creatorHandle: "@mentor",
    creatorBio: "Structured 1:1 career mentoring and interview preparation.",
    programLabel: "Career Roadmap",
    taskLabel: "Milestone",
    primaryMetricName: "Mock Interview Score",
    primaryMetricUnit: "/100",
    secondaryMetricName: "Applications",
    secondaryMetricUnit: "apps/wk",
    habitDefaults: [
      { id: "h-dsa", label: "Practice Problems", target: "2 problems" },
      { id: "h-outreach", label: "Networking / Outreach", target: "3 messages/day" },
    ],
    swapLibrary: [
      {
        name: "System Design Deep Dive",
        category: "Architecture",
        videoUrl: "",
        cue: "Walk through requirements, bottlenecks, and tradeoffs.",
      },
      {
        name: "Resume Impact Audit",
        category: "Positioning",
        videoUrl: "",
        cue: "Quantify top achievements with measurable outcomes.",
      },
    ],
  },
  tutor: {
    id: "tutor",
    name: "Study & Exam Coaching",
    tagline: "Study plans, mock test tracking, revision drills & check-ins",
    creatorName: "Tutor",
    creatorHandle: "@tutor",
    creatorBio: "Structured study plans, mock test analysis, and weekly guidance.",
    programLabel: "Study Plan",
    taskLabel: "Study Drill",
    primaryMetricName: "Mock Test Score",
    primaryMetricUnit: "%",
    secondaryMetricName: "Deep Focus Hours",
    secondaryMetricUnit: "hrs/wk",
    habitDefaults: [
      { id: "h-focus", label: "Deep Focus Blocks", target: "4 sessions" },
      { id: "h-err", label: "Error Log Review", target: "20 mins" },
    ],
    swapLibrary: [
      {
        name: "Timed Practice Set",
        category: "Practice",
        videoUrl: "",
        cue: "Flag slow questions and review them in your error log.",
      },
      {
        name: "Active Recall Revision",
        category: "Revision",
        videoUrl: "",
        cue: "Test yourself without notes before checking answers.",
      },
    ],
  },
};

export const INITIAL_OFFICE_HOURS: OfficeHoursConfig = {
  enabled: true,
  days: "Mon – Fri",
  startTime: "09:00",
  endTime: "18:00",
  autoReplyMessage:
    "Got your message! I review check-ins every morning and reply during office hours.",
};
