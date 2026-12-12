export type SessionRole = "coach" | "client";

export interface StoredSession {
  role: SessionRole;
  token: string;
}

const SESSION_KEY = "coachos_active_session_v2";
const LEGACY_KEYS = ["coachos_auth_token", "coachos_client_portal_token"];

export function getStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      (parsed.role === "coach" || parsed.role === "client") &&
      typeof parsed.token === "string" &&
      parsed.token.length > 0
    ) {
      return { role: parsed.role, token: parsed.token };
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: StoredSession) {
  if (typeof window === "undefined") return;
  LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event("coachos-session-change"));
}

export function clearStoredSession() {
  if (typeof window === "undefined") return;
  LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
  localStorage.removeItem(SESSION_KEY);
  window.dispatchEvent(new Event("coachos-session-change"));
}
