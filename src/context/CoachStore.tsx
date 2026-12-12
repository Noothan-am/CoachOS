"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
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
import { INITIAL_OFFICE_HOURS } from "@/data/mockData";
import { api, AuthUser, BillingStatus } from "@/lib/api";
import {
  clearStoredSession,
  getStoredSession,
  SessionRole,
  setStoredSession,
} from "@/lib/session";

export interface PricingPromptState {
  open: boolean;
  title?: string;
  reason?: string;
  feature?: string;
}

interface CoachStoreContextValue {
  authReady: boolean;
  sessionRole: SessionRole | null;
  apiStatus: "loading" | "connected" | "offline";
  activeNiche: NicheId;
  setActiveNiche: (niche: NicheId) => void;
  authUser: AuthUser | null;
  billing: BillingStatus | null;
  pricingPrompt: PricingPromptState;
  openPricingModal: (opts?: { title?: string; reason?: string; feature?: string }) => void;
  closePricingModal: () => void;
  downgradeToFree: () => Promise<void>;
  refreshBilling: () => Promise<BillingStatus | null>;
  applyBillingStatus: (next: BillingStatus) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    niche: NicheId;
    handle?: string;
    bio?: string;
  }) => Promise<void>;
  logout: () => void;
  clients: ClientProfile[];
  programs: CoachingProgram[];
  checkIns: CheckInSubmission[];
  messages: ChatMessage[];
  packages: StorefrontPackage[];
  officeHours: OfficeHoursConfig;
  setOfficeHours: React.Dispatch<React.SetStateAction<OfficeHoursConfig>>;
  addClient: (input: {
    niche?: NicheId;
    name: string;
    email: string;
    goal: string;
    tier: PlanTier;
    monthlyFee: number;
    injuriesOrConstraints: string;
    equipmentOrTools: string;
    password?: string;
    startingMetric?: number;
  }) => Promise<ClientProfile>;
  setClientOnboarding: (clientId: string, onboarded: boolean) => Promise<void>;
  checkoutStorefront: (input: {
    packageId?: string;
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
  }) => Promise<ClientProfile>;
  toggleClientHabit: (clientId: string, habitId: string) => void;
  logClientWorkout: (
    clientId: string,
    taskId: string,
    sets: { setNumber: number; weight: number; reps: number; completed: boolean }[],
    formClipUrl?: string
  ) => Promise<void>;
  assignClientProgram: (clientId: string, programId: string) => Promise<void>;
  createProgram: (payload: {
    title: string;
    niche: NicheId;
    durationWeeks?: number;
    firstDayLabel?: string;
    clientId?: string;
  }) => Promise<string | null>;
  cloneProgramForClient: (
    programId: string,
    clientId: string,
    title?: string
  ) => Promise<{
    programId: string;
    dayIdMap: Record<string, string>;
    taskIdMap: Record<string, string>;
  } | null>;
  addProgramDay: (programId: string, dayLabel: string, focus?: string) => Promise<void>;
  addProgramTask: (programId: string, dayId: string, task: Omit<ProgramTask, "id">) => Promise<void>;
  updateProgramTask: (
    programId: string,
    dayId: string,
    taskId: string,
    updates: Partial<Omit<ProgramTask, "id">>
  ) => Promise<void>;
  swapProgramTask: (
    programId: string,
    dayId: string,
    taskId: string,
    replacement: { name: string; category: string; videoUrl: string; cue: string }
  ) => void;
  removeProgramTask: (programId: string, dayId: string, taskId: string) => Promise<void>;
  submitCheckInReview: (
    checkInId: string,
    feedback: { text: string; mediaType?: "voice" | "video"; mediaDurationSec?: number }
  ) => void;
  submitClientCheckIn: (input: {
    clientId: string;
    primaryMetricValue: number;
    workoutsOrTasksCompleted: number;
    sleepOrFocusScore: number;
    energyOrConfidenceScore: number;
    wins: string;
    struggles: string;
  }) => void;
  sendChatMessage: (
    clientId: string,
    sender: "coach" | "client",
    text: string,
    attachment?: { label: string; url: string }
  ) => void;
}

const CoachStoreContext = createContext<CoachStoreContextValue | null>(null);

export function CoachStoreProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [sessionRole, setSessionRole] = useState<SessionRole | null>(null);
  const [apiStatus, setApiStatus] = useState<"loading" | "connected" | "offline">("loading");
  const [activeNiche, setActiveNiche] = useState<NicheId>("fitness");
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [billing, setBilling] = useState<BillingStatus | null>(null);
  const [pricingPrompt, setPricingPrompt] = useState<PricingPromptState>({
    open: false,
  });

  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [programs, setPrograms] = useState<CoachingProgram[]>([]);
  const [checkIns, setCheckIns] = useState<CheckInSubmission[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [packages, setPackages] = useState<StorefrontPackage[]>([]);
  const [officeHours, setOfficeHoursState] = useState<OfficeHoursConfig>(INITIAL_OFFICE_HOURS);

  const openPricingModal = useCallback(
    (opts?: { title?: string; reason?: string; feature?: string }) => {
      setPricingPrompt({
        open: true,
        title: opts?.title,
        reason: opts?.reason,
        feature: opts?.feature,
      });
    },
    []
  );

  const closePricingModal = useCallback(() => {
    setPricingPrompt({ open: false });
  }, []);

  const handlePaywallError = useCallback(
    (err: unknown): boolean => {
      const e = err as Error & { status?: number; code?: string };
      if (e?.status === 402 || e?.code === "CLIENT_LIMIT_REACHED" || e?.code === "PREMIUM_REQUIRED") {
        openPricingModal({
          title:
            e.code === "CLIENT_LIMIT_REACHED"
              ? "Client Limit Reached — Upgrade to Add More"
              : "Premium Feature — Upgrade to Unlock",
          reason: e.message,
        });
        return true;
      }
      return false;
    },
    [openPricingModal]
  );

  const clearCoachData = useCallback(() => {
    setAuthUser(null);
    setBilling(null);
    setClients([]);
    setPrograms([]);
    setCheckIns([]);
    setMessages([]);
  }, []);

  const loadCoachWorkspace = useCallback(async (token: string) => {
    const [meRes, data] = await Promise.all([api.me(token), api.bootstrap()]);
    setAuthUser(meRes.user);
    setClients(data.clients);
    setPrograms(data.programs);
    setCheckIns(data.checkIns);
    setMessages(data.messages);
    if (data.packages?.length) setPackages(data.packages);
    if (data.officeHours) setOfficeHoursState(data.officeHours);
    if (data.billing) setBilling(data.billing);
    setApiStatus("connected");
  }, []);

  const syncSession = useCallback(async () => {
    const session = getStoredSession();
    if (!session) {
      setSessionRole(null);
      clearCoachData();
      setApiStatus("connected");
      setAuthReady(true);
      return;
    }

    setSessionRole(session.role);
    if (session.role === "coach") {
      try {
        await loadCoachWorkspace(session.token);
      } catch {
        clearStoredSession();
        setSessionRole(null);
        clearCoachData();
      }
    } else {
      clearCoachData();
    }
    setAuthReady(true);
  }, [clearCoachData, loadCoachWorkspace]);

  useEffect(() => {
    syncSession();
    const onSessionEvent = () => {
      syncSession();
    };
    window.addEventListener("coachos-session-change", onSessionEvent);
    window.addEventListener("storage", onSessionEvent);
    return () => {
      window.removeEventListener("coachos-session-change", onSessionEvent);
      window.removeEventListener("storage", onSessionEvent);
    };
  }, [syncSession]);

  // Background refresh ONLY when authenticated as a Coach
  useEffect(() => {
    if (sessionRole !== "coach") return;
    const refresh = () => {
      const session = getStoredSession();
      if (session?.role !== "coach") return;
      api
        .bootstrap()
        .then((data) => {
          setClients(data.clients);
          setPrograms(data.programs);
          setCheckIns(data.checkIns);
          setMessages(data.messages);
          if (data.packages?.length) setPackages(data.packages);
          if (data.officeHours) setOfficeHoursState(data.officeHours);
          if (data.billing) setBilling(data.billing);
          setApiStatus("connected");
        })
        .catch(() => {});
    };
    window.addEventListener("focus", refresh);
    const interval = setInterval(refresh, 6000);
    return () => {
      window.removeEventListener("focus", refresh);
      clearInterval(interval);
    };
  }, [sessionRole]);

  const applyBillingStatus = useCallback((next: BillingStatus) => {
    setBilling(next);
    setAuthUser((prev) => (prev ? { ...prev, plan: next.plan } : prev));
  }, []);

  const refreshBilling = useCallback(async () => {
    try {
      const next = await api.billingStatus();
      applyBillingStatus(next);
      return next;
    } catch {
      return null;
    }
  }, [applyBillingStatus]);

  const downgradeToFree = async () => {
    const res = await api.downgradeToFree();
    applyBillingStatus(res);
    closePricingModal();
  };

  const setOfficeHours: React.Dispatch<React.SetStateAction<OfficeHoursConfig>> = (
    updater
  ) => {
    setOfficeHoursState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      api.updateOfficeHours(next).catch(() => {});
      return next;
    });
  };

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    setStoredSession({ role: "coach", token: res.token });
    setSessionRole("coach");
    setAuthUser(res.user);
    setActiveNiche(res.user.niche);
    await loadCoachWorkspace(res.token);
  };

  const register: CoachStoreContextValue["register"] = async (payload) => {
    const res = await api.register(payload);
    setStoredSession({ role: "coach", token: res.token });
    setSessionRole("coach");
    setAuthUser(res.user);
    setActiveNiche(res.user.niche);
    await loadCoachWorkspace(res.token);
  };

  const logout = () => {
    clearStoredSession();
    setSessionRole(null);
    clearCoachData();
    closePricingModal();
  };

  const addClient: CoachStoreContextValue["addClient"] = async (input) => {
    try {
      const res = await api.createClient({
        niche: input.niche ?? activeNiche,
        ...input,
        onboarded: true,
      });
      const fresh = await api.bootstrap();
      setClients(fresh.clients);
      setMessages(fresh.messages);
      if (fresh.billing) setBilling(fresh.billing);
      return res.client;
    } catch (err) {
      handlePaywallError(err);
      throw err;
    }
  };

  const setClientOnboarding = async (clientId: string, onboarded: boolean) => {
    try {
      const res = await api.setClientOnboarding(clientId, onboarded);
      setClients((prev) => prev.map((c) => (c.id === clientId ? res.client : c)));
      const b = await api.billingStatus();
      setBilling(b);
    } catch (err) {
      handlePaywallError(err);
    }
  };

  const checkoutStorefront: CoachStoreContextValue["checkoutStorefront"] = async (
    input
  ) => {
    const res = await api.checkoutStorefront({ niche: activeNiche, ...input });
    if (getStoredSession()?.role === "coach") {
      const fresh = await api.bootstrap();
      setClients(fresh.clients);
      setMessages(fresh.messages);
      if (fresh.packages?.length) setPackages(fresh.packages);
      if (fresh.billing) setBilling(fresh.billing);
    }
    return res.client;
  };

  const toggleClientHabit = (clientId: string, habitId: string) => {
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;
        return {
          ...c,
          daysSinceActive: 0,
          habits: c.habits.map((h) =>
            h.id === habitId
              ? {
                  ...h,
                  completed: !h.completed,
                  streak: !h.completed ? h.streak + 1 : Math.max(0, h.streak - 1),
                }
              : h
          ),
        };
      })
    );
    api
      .toggleHabit(clientId, habitId)
      .then((res) => {
        setClients((prev) => prev.map((c) => (c.id === clientId ? res.client : c)));
      })
      .catch(() => {});
  };

  const logClientWorkout: CoachStoreContextValue["logClientWorkout"] = async (
    clientId,
    taskId,
    sets,
    formClipUrl
  ) => {
    try {
      const res = await api.logWorkout(clientId, { taskId, sets, formClipUrl });
      setClients((prev) => prev.map((c) => (c.id === clientId ? res.client : c)));
    } catch {
      // ignore
    }
  };

  const assignClientProgram = async (clientId: string, programId: string) => {
    setClients((prev) =>
      prev.map((c) => (c.id === clientId ? { ...c, programId } : c))
    );
    try {
      const res = await api.updateClient(clientId, { programId });
      setClients((prev) => prev.map((c) => (c.id === clientId ? res.client : c)));
    } catch {
      // ignore
    }
  };

  const createProgram: CoachStoreContextValue["createProgram"] = async (payload) => {
    try {
      const res = await api.createProgram(payload);
      setPrograms(res.programs);
      setClients(res.clients);
      return res.programId;
    } catch (err) {
      handlePaywallError(err);
      return null;
    }
  };

  const cloneProgramForClient: CoachStoreContextValue["cloneProgramForClient"] = async (
    programId,
    clientId,
    title
  ) => {
    try {
      const res = await api.cloneProgramForClient(programId, clientId, title);
      setPrograms(res.programs);
      setClients(res.clients);
      return {
        programId: res.programId,
        dayIdMap: res.dayIdMap,
        taskIdMap: res.taskIdMap,
      };
    } catch (err) {
      handlePaywallError(err);
      return null;
    }
  };

  const addProgramDay: CoachStoreContextValue["addProgramDay"] = async (
    programId,
    dayLabel,
    focus
  ) => {
    try {
      const res = await api.addProgramDay(programId, dayLabel, focus);
      setPrograms(res.programs);
    } catch {
      // ignore
    }
  };

  const addProgramTask: CoachStoreContextValue["addProgramTask"] = async (
    programId,
    dayId,
    task
  ) => {
    try {
      const res = await api.addProgramTask(programId, dayId, task);
      setPrograms(res.programs);
    } catch {
      // ignore
    }
  };

  const updateProgramTask: CoachStoreContextValue["updateProgramTask"] = async (
    programId,
    dayId,
    taskId,
    updates
  ) => {
    try {
      const res = await api.updateProgramTask(programId, dayId, taskId, updates);
      setPrograms(res.programs);
    } catch {
      // ignore
    }
  };

  const swapProgramTask: CoachStoreContextValue["swapProgramTask"] = (
    programId,
    dayId,
    taskId,
    replacement
  ) => {
    api
      .swapProgramTask(programId, dayId, taskId, replacement)
      .then((res) => setPrograms(res.programs))
      .catch(() => {});
  };

  const removeProgramTask = async (programId: string, dayId: string, taskId: string) => {
    try {
      const res = await api.removeProgramTask(programId, dayId, taskId);
      setPrograms(res.programs);
    } catch {
      // ignore
    }
  };

  const submitCheckInReview: CoachStoreContextValue["submitCheckInReview"] = (
    checkInId,
    feedback
  ) => {
    api
      .reviewCheckIn(checkInId, feedback)
      .then((res) => {
        setCheckIns(res.checkIns);
        setMessages(res.messages);
      })
      .catch(() => {});
  };

  const submitClientCheckIn: CoachStoreContextValue["submitClientCheckIn"] = (input) => {
    api
      .submitCheckIn(input)
      .then((res) => {
        setCheckIns(res.checkIns);
        setClients((prev) =>
          prev.map((c) => (c.id === input.clientId ? res.client : c))
        );
      })
      .catch(() => {});
  };

  const sendChatMessage = (
    clientId: string,
    sender: "coach" | "client",
    text: string,
    attachment?: { label: string; url: string }
  ) => {
    if (!text.trim() && !attachment?.url) return;
    api
      .sendMessage(clientId, {
        sender,
        text: text.trim(),
        attachmentLabel: attachment?.label,
        attachmentUrl: attachment?.url,
      })
      .then((res) => setMessages(res.messages))
      .catch(() => {});
  };

  return (
    <CoachStoreContext.Provider
      value={{
        authReady,
        sessionRole,
        apiStatus,
        activeNiche,
        setActiveNiche,
        authUser,
        billing,
        pricingPrompt,
        openPricingModal,
        closePricingModal,
        downgradeToFree,
        refreshBilling,
        applyBillingStatus,
        login,
        register,
        logout,
        clients,
        programs,
        checkIns,
        messages,
        packages,
        officeHours,
        setOfficeHours,
        addClient,
        setClientOnboarding,
        checkoutStorefront,
        toggleClientHabit,
        logClientWorkout,
        assignClientProgram,
        createProgram,
        cloneProgramForClient,
        addProgramDay,
        addProgramTask,
        updateProgramTask,
        swapProgramTask,
        removeProgramTask,
        submitCheckInReview,
        submitClientCheckIn,
        sendChatMessage,
      }}
    >
      {children}
    </CoachStoreContext.Provider>
  );
}

export function useCoachStore() {
  const ctx = useContext(CoachStoreContext);
  if (!ctx) throw new Error("useCoachStore must be used inside CoachStoreProvider");
  return ctx;
}
