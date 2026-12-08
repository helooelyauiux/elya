// Tiny Supabase client (no extra packages): email+password sign-in and a key/value table.
const BASE = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const OWNER = import.meta.env.VITE_OWNER_EMAIL as string | undefined;

export const cloudConfigured = Boolean(BASE && ANON && OWNER);

type Session = { access_token: string; refresh_token: string; expires_at: number };
const SESSION_KEY = "elya-session";

function readSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    return s && s.access_token ? (s as Session) : null;
  } catch { return null; }
}
function writeSession(s: Session | null) {
  try { if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s)); else localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
}

export const hasSession = () => readSession() !== null;
export function signOut() { writeSession(null); }

async function tokenRequest(grant: "password" | "refresh_token", body: Record<string, string>): Promise<Session> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/auth/v1/token?grant_type=${grant}`, {
      method: "POST",
      headers: { apikey: ANON as string, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch { throw new Error("Couldn't reach your database. Check your connection."); }
  if (res.status === 400 || res.status === 401) throw new Error(grant === "password" ? "That password isn't right." : "signed-out");
  if (!res.ok) throw new Error("Couldn't sign in right now. Try again in a moment.");
  const j = await res.json();
  const session: Session = {
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    expires_at: j.expires_at ?? Math.floor(Date.now() / 1000) + j.expires_in,
  };
  writeSession(session);
  return session;
}

export function signIn(password: string) {
  return tokenRequest("password", { email: OWNER as string, password });
}

async function accessToken(): Promise<string> {
  let s = readSession();
  if (!s) throw new Error("signed-out");
  if (s.expires_at - 60 < Date.now() / 1000) {
    try { s = await tokenRequest("refresh_token", { refresh_token: s.refresh_token }); }
    catch (e) {
      if (e instanceof Error && e.message === "signed-out") writeSession(null);
      throw e;
    }
  }
  return s.access_token;
}

async function rest(path: string, init: RequestInit = {}) {
  const token = await accessToken();
  const res = await fetch(`${BASE}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: ANON as string,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (res.status === 401) { writeSession(null); throw new Error("signed-out"); }
  if (!res.ok) throw new Error(`db-${res.status}`);
  return res;
}

export async function loadKey<T>(key: string): Promise<T | undefined> {
  const res = await rest(`app_state?key=eq.${encodeURIComponent(key)}&select=value`);
  const rows = (await res.json()) as { value: T }[];
  return rows.length ? rows[0].value : undefined;
}

export async function saveKey<T>(key: string, value: T) {
  await rest("app_state?on_conflict=key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ key, value, updated_at: new Date().toISOString() }),
  });
}
