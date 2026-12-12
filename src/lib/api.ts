import {
  ChatMessage,
  CheckInSubmission,
  ClientProfile,
  CoachingProgram,
  NicheId,
  OfficeHoursConfig,
  PlanTier,
  ProgramTask,
  StorefrontPackage,
} from "@/types/coach";
import { getStoredSession } from "@/lib/session";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

export const API_ORIGIN = API_BASE.replace(/\/api\/?$/, "");

export type CoachPlanId = "free" | "pro" | "scale";

export interface CoachPlanDefinition {
  id: CoachPlanId;
  name: string;
  priceInr: number;
  billingLabel: string;
  maxClients: number;
  clientRangeLabel: string;
  premiumFeatures: boolean;
  badge?: string;
  description: string;
  features: string[];
}

export interface CoachPaymentRecord {
  id: string;
  plan: CoachPlanId;
  amountInr: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  status: string;
  failureReason: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface RazorpayOrderResponse {
  orderId: string;
  amount: number;
  amountInr: number;
  currency: string;
  keyId: string;
  plan: "pro" | "scale";
  planName: string;
  maxClients: number;
  coach: {
    name: string;
    email: string;
  };
}

export interface BillingStatus {
  plan: CoachPlanId;
  planInfo: CoachPlanDefinition;
  activeClientCount: number;
  maxClients: number;
  premiumUnlocked: boolean;
  razorpayConfigured: boolean;
  razorpayMode: "live" | "test" | "unconfigured";
  plans: CoachPlanDefinition[];
  payments: CoachPaymentRecord[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  niche: NicheId;
  handle: string;
  bio?: string;
  plan?: CoachPlanId;
}

export interface BootstrapResponse {
  clients: ClientProfile[];
  programs: CoachingProgram[];
  checkIns: CheckInSubmission[];
  messages: ChatMessage[];
  packages: StorefrontPackage[];
  officeHours: OfficeHoursConfig;
  billing?: BillingStatus;
}

export interface ClientPortalData {
  client: ClientProfile;
  coach: {
    name: string;
    handle: string;
    email: string;
    bio: string;
    nicheLabel: string;
    officeHours: OfficeHoursConfig;
  };
  program: CoachingProgram | null;
  checkIns: CheckInSubmission[];
  messages: ChatMessage[];
}

export type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export interface FoodLogEntry {
  id: string;
  clientId: string;
  logDate: string;
  mealType: MealType;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  coachFeedback: string;
  editedByCoach: boolean;
}

export interface DailyNutritionData {
  date: string;
  target: {
    caloriesTarget: number;
    proteinTarget: number;
    carbsTarget: number;
    fatTarget: number;
    coachNote: string;
  };
  meals: FoodLogEntry[];
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  recentDates: string[];
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const effectiveToken = token ?? getStoredSession()?.token ?? null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `API Error (${res.status})`;
    let code: string | undefined;
    try {
      const errBody = await res.json();
      if (errBody?.error) message = errBody.error;
      if (errBody?.code) code = errBody.code;
    } catch {
      // ignore non-JSON error
    }
    const err = new Error(message) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = code;
    throw err;
  }
  return res.json() as Promise<T>;
}

export const api = {
  authStatus: () => request<{ hasCoach: boolean }>("/auth/status", {}, null),

  storefrontInfo: () =>
    request<{
      coach: {
        id: string;
        name: string;
        handle: string;
        bio: string;
        niche: NicheId;
      } | null;
      packages: StorefrontPackage[];
    }>("/storefront/info", {}, null),

  bootstrap: () => request<BootstrapResponse>("/bootstrap"),

  billingStatus: () => request<BillingStatus>("/billing/status"),

  downgradeToFree: () =>
    request<BillingStatus & { downgraded: boolean }>("/billing/downgrade", {
      method: "POST",
    }),

  createRazorpayOrder: (plan: "pro" | "scale") =>
    request<RazorpayOrderResponse>("/billing/razorpay/create-order", {
      method: "POST",
      body: JSON.stringify({ plan }),
    }),

  verifyRazorpayPayment: (payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) =>
    request<BillingStatus & { verified: boolean; orderId: string; paymentId: string }>(
      "/billing/razorpay/verify",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  cancelRazorpayOrder: (razorpay_order_id: string, reason?: string) =>
    request<BillingStatus>("/billing/razorpay/cancel", {
      method: "POST",
      body: JSON.stringify({ razorpay_order_id, reason }),
    }),

  login: (email: string, password: string) =>
    request<{ token: string; user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    niche: NicheId;
    handle?: string;
    bio?: string;
  }) =>
    request<{ token: string; user: AuthUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  me: (token: string) => request<{ user: AuthUser }>("/auth/me", {}, token),

  createClient: (payload: {
    niche: NicheId;
    name: string;
    email: string;
    goal: string;
    tier: PlanTier;
    monthlyFee: number;
    injuriesOrConstraints: string;
    equipmentOrTools: string;
    password?: string;
    onboarded?: boolean;
    startingMetric?: number;
  }) =>
    request<{ client: ClientProfile }>("/clients", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  setClientOnboarding: (clientId: string, onboarded: boolean) =>
    request<{ client: ClientProfile }>(`/clients/${clientId}/onboarding`, {
      method: "PATCH",
      body: JSON.stringify({ onboarded }),
    }),

  updateClient: (
    clientId: string,
    payload: {
      goal?: string;
      notes?: string;
      programId?: string;
      injuriesOrConstraints?: string;
      equipmentOrTools?: string;
    }
  ) =>
    request<{ client: ClientProfile }>(`/clients/${clientId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  toggleHabit: (clientId: string, habitId: string) =>
    request<{ client: ClientProfile }>(
      `/clients/${clientId}/habits/${habitId}/toggle`,
      { method: "POST" }
    ),

  logWorkout: (
    clientId: string,
    payload: {
      taskId: string;
      sets: { setNumber: number; weight: number; reps: number; completed: boolean }[];
      formClipUrl?: string;
    }
  ) =>
    request<{ id: string; client: ClientProfile }>(
      `/clients/${clientId}/workout-logs`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  createProgram: (payload: {
    title: string;
    niche: NicheId;
    durationWeeks?: number;
    level?: string;
    firstDayLabel?: string;
    clientId?: string;
  }) =>
    request<{
      programId: string;
      dayId: string;
      programs: CoachingProgram[];
      clients: ClientProfile[];
    }>("/programs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  cloneProgramForClient: (
    programId: string,
    clientId: string,
    title?: string
  ) =>
    request<{
      programId: string;
      dayIdMap: Record<string, string>;
      taskIdMap: Record<string, string>;
      programs: CoachingProgram[];
      clients: ClientProfile[];
    }>(`/programs/${programId}/clone`, {
      method: "POST",
      body: JSON.stringify({ clientId, title }),
    }),

  addProgramDay: (programId: string, dayLabel: string, focus?: string) =>
    request<{ dayId: string; programs: CoachingProgram[] }>(
      `/programs/${programId}/days`,
      {
        method: "POST",
        body: JSON.stringify({ dayLabel, focus: focus ?? "" }),
      }
    ),

  addProgramTask: (
    programId: string,
    dayId: string,
    task: Omit<ProgramTask, "id">
  ) =>
    request<{ taskId: string; programs: CoachingProgram[] }>(
      `/programs/${programId}/days/${dayId}/tasks`,
      {
        method: "POST",
        body: JSON.stringify(task),
      }
    ),

  updateProgramTask: (
    programId: string,
    dayId: string,
    taskId: string,
    updates: Partial<Omit<ProgramTask, "id">>
  ) =>
    request<{ programs: CoachingProgram[] }>(
      `/programs/${programId}/days/${dayId}/tasks/${taskId}`,
      {
        method: "PATCH",
        body: JSON.stringify(updates),
      }
    ),

  swapProgramTask: (
    programId: string,
    dayId: string,
    taskId: string,
    replacement: { name: string; category: string; videoUrl: string; cue: string }
  ) =>
    request<{ programs: CoachingProgram[] }>(
      `/programs/${programId}/days/${dayId}/tasks/${taskId}/swap`,
      {
        method: "PATCH",
        body: JSON.stringify(replacement),
      }
    ),

  removeProgramTask: (programId: string, dayId: string, taskId: string) =>
    request<{ deleted: boolean; programs: CoachingProgram[] }>(
      `/programs/${programId}/days/${dayId}/tasks/${taskId}`,
      { method: "DELETE" }
    ),

  submitCheckIn: (payload: {
    clientId: string;
    primaryMetricValue: number;
    workoutsOrTasksCompleted: number;
    sleepOrFocusScore: number;
    energyOrConfidenceScore: number;
    wins: string;
    struggles: string;
  }) =>
    request<{
      checkInId: string;
      checkIns: CheckInSubmission[];
      client: ClientProfile;
    }>("/check-ins", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  reviewCheckIn: (
    checkInId: string,
    feedback: {
      text: string;
      mediaType?: "voice" | "video";
      mediaDurationSec?: number;
      mediaUrl?: string;
    }
  ) =>
    request<{ checkIns: CheckInSubmission[]; messages: ChatMessage[] }>(
      `/check-ins/${checkInId}/review`,
      {
        method: "POST",
        body: JSON.stringify(feedback),
      }
    ),

  sendMessage: (
    clientId: string,
    payload: {
      sender: "coach" | "client";
      text: string;
      attachmentLabel?: string;
      attachmentUrl?: string;
    }
  ) =>
    request<{ messageId: string; messages: ChatMessage[] }>(
      `/messages/${clientId}`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  updateOfficeHours: (config: OfficeHoursConfig) =>
    request<{ officeHours: OfficeHoursConfig }>("/settings/office-hours", {
      method: "PATCH",
      body: JSON.stringify(config),
    }),

  checkoutStorefront: (payload: {
    packageId?: string;
    niche: NicheId;
    name: string;
    email: string;
    goal: string;
    tier: PlanTier;
    monthlyFee: number;
    injuriesOrConstraints: string;
    equipmentOrTools: string;
    waiverSigned: boolean;
    provider: "stripe_mock" | "razorpay_mock";
    password?: string;
  }) =>
    request<{ subscriptionId: string; client: ClientProfile }>(
      "/storefront/checkout",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  // Client Portal Auth & Scoped API
  clientLogin: (email: string, password: string) =>
    request<{ token: string; portal: ClientPortalData }>("/client-auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  clientRequestAccess: (payload: {
    name: string;
    email: string;
    password: string;
    niche: NicheId;
    goal?: string;
  }) =>
    request<{ pending: boolean; message: string }>("/client-auth/request-access", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  portalMe: (token: string) =>
    request<ClientPortalData>("/portal/me", {}, token),

  portalUpdateDetails: (
    token: string,
    payload: {
      goal?: string;
      injuriesOrConstraints?: string;
      equipmentOrTools?: string;
    }
  ) =>
    request<ClientPortalData>(
      "/portal/me",
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
      token
    ),

  portalToggleHabit: (token: string, habitId: string) =>
    request<ClientPortalData>(
      `/portal/habits/${habitId}/toggle`,
      { method: "POST" },
      token
    ),

  portalLogTask: (
    token: string,
    payload: {
      taskId: string;
      taskName?: string;
      completed: boolean;
      formClipUrl?: string;
      formClipLabel?: string;
    }
  ) =>
    request<ClientPortalData>(
      "/portal/workout-logs",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    ),

  portalSubmitCheckIn: (
    token: string,
    payload: {
      primaryMetricValue: number;
      workoutsOrTasksCompleted: number;
      sleepOrFocusScore?: number;
      energyOrConfidenceScore?: number;
      wins: string;
      struggles: string;
    }
  ) =>
    request<ClientPortalData>(
      "/portal/check-ins",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    ),

  portalSendMessage: (
    token: string,
    payload: { text: string; attachmentLabel?: string; attachmentUrl?: string }
  ) =>
    request<ClientPortalData>(
      "/portal/messages",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    ),

  // Daily Food & Calories — Coach endpoints
  coachGetNutrition: (clientId: string, date?: string) =>
    request<DailyNutritionData>(
      `/nutrition/${clientId}${date ? `?date=${encodeURIComponent(date)}` : ""}`
    ),

  coachUpdateNutritionTarget: (
    clientId: string,
    payload: {
      caloriesTarget: number;
      proteinTarget: number;
      carbsTarget: number;
      fatTarget: number;
      coachNote: string;
    },
    date?: string
  ) =>
    request<DailyNutritionData>(
      `/nutrition/${clientId}/target${date ? `?date=${encodeURIComponent(date)}` : ""}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    ),

  coachAddMeal: (
    clientId: string,
    payload: {
      logDate: string;
      mealType: MealType;
      foodName: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      coachFeedback?: string;
    }
  ) =>
    request<DailyNutritionData>(`/nutrition/${clientId}/meals`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  coachAlterMeal: (
    clientId: string,
    mealId: string,
    payload: {
      mealType?: MealType;
      foodName?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
      coachFeedback?: string;
    }
  ) =>
    request<DailyNutritionData>(`/nutrition/${clientId}/meals/${mealId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  coachDeleteMeal: (clientId: string, mealId: string) =>
    request<DailyNutritionData>(`/nutrition/${clientId}/meals/${mealId}`, {
      method: "DELETE",
    }),

  // Daily Food & Calories — Client Portal endpoints
  portalGetNutrition: (token: string, date?: string) =>
    request<DailyNutritionData>(
      `/portal/nutrition${date ? `?date=${encodeURIComponent(date)}` : ""}`,
      {},
      token
    ),

  portalAddMeal: (
    token: string,
    payload: {
      logDate: string;
      mealType: MealType;
      foodName: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
    }
  ) =>
    request<DailyNutritionData>(
      "/portal/nutrition/meals",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    ),

  portalUpdateMeal: (
    token: string,
    mealId: string,
    payload: {
      mealType?: MealType;
      foodName?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
    }
  ) =>
    request<DailyNutritionData>(
      `/portal/nutrition/meals/${mealId}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
      token
    ),

  portalDeleteMeal: (token: string, mealId: string) =>
    request<DailyNutritionData>(
      `/portal/nutrition/meals/${mealId}`,
      { method: "DELETE" },
      token
    ),

  uploadFile: async (file: File, explicitToken?: string | null) => {
    const formData = new FormData();
    formData.append("file", file);
    const token = explicitToken ?? getStoredSession()?.token ?? null;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}/uploads`, {
      method: "POST",
      headers,
      body: formData,
    });
    if (!res.ok) {
      let message = "Upload failed";
      let code: string | undefined;
      try {
        const errBody = await res.json();
        if (errBody?.error) message = errBody.error;
        if (errBody?.code) code = errBody.code;
      } catch {
        // ignore
      }
      const err = new Error(message) as Error & { status?: number; code?: string };
      err.status = res.status;
      err.code = code;
      throw err;
    }
    return res.json() as Promise<{
      filename: string;
      originalName: string;
      url: string;
      size: number;
    }>;
  },
};
