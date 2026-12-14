const envUrl =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SUPABASE_URL) ||
  '';
const envAnonKey =
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_KEY)) ||
  '';

const TABLE_NAME = 'mono_dergi_state';
const ROW_ID = 'main';
const SESSION_STORAGE_KEY = 'mono_supabase_session_v1';

const listeners = new Set();
let currentSession = readStoredSession();

function baseUrl() {
  return String(envUrl || '').replace(/\/+$/, '');
}

function readStoredSession() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.access_token) return null;
    return parsed;
  } catch (_) {
    return null;
  }
}

function writeStoredSession(session) {
  currentSession = session || null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (session) {
        window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        window.localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    }
  } catch (_) {}

  listeners.forEach((cb) => {
    try {
      cb(session ? 'SIGNED_IN' : 'SIGNED_OUT', session);
    } catch (_) {}
  });
}

function authHeaders(useUserToken = true) {
  const headers = {
    apikey: envAnonKey.trim(),
    'Content-Type': 'application/json',
  };
  const token = useUserToken && currentSession?.access_token ? currentSession.access_token : envAnonKey.trim();
  headers.Authorization = `Bearer ${token}`;
  return headers;
}

export function isSupabaseConfigured() {
  return Boolean(
    typeof envUrl === 'string' &&
      envUrl.trim().length > 0 &&
      typeof envAnonKey === 'string' &&
      envAnonKey.trim().length > 0
  );
}

export const supabase = isSupabaseConfigured()
  ? {
      auth: {
        getSession: async () => ({ data: { session: currentSession }, error: null }),
        signInWithPassword: async ({ email, password }) => signInEditorWithEmail(email, password),
        signOut: async () => signOutEditor(),
        onAuthStateChange: (cb) => onAuthStateChange(cb),
      },
    }
  : null;

export async function getCurrentSession() {
  if (!isSupabaseConfigured()) return null;
  currentSession = readStoredSession();
  return currentSession;
}

export function onAuthStateChange(callback) {
  if (typeof callback !== 'function') {
    return { data: { subscription: { unsubscribe() {} } } };
  }
  listeners.add(callback);
  return {
    data: {
      subscription: {
        unsubscribe() {
          listeners.delete(callback);
        },
      },
    },
  };
}

export async function signInEditorWithEmail(email, password) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase bağlantısı yapılandırılmamış.');
  }

  const res = await fetch(`${baseUrl()}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: authHeaders(false),
    body: JSON.stringify({ email, password }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error_description || payload?.msg || payload?.message || 'Giriş başarısız oldu.');
  }

  const session = {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    expires_at: payload.expires_at,
    user: payload.user || null,
  };

  writeStoredSession(session);
  return { session, user: session.user };
}

export async function signOutEditor() {
  if (!isSupabaseConfigured()) {
    writeStoredSession(null);
    return;
  }

  try {
    if (currentSession?.access_token) {
      await fetch(`${baseUrl()}/auth/v1/logout`, {
        method: 'POST',
        headers: authHeaders(true),
      });
    }
  } catch (_) {}

  writeStoredSession(null);
}

export async function fetchRemoteState() {
  if (!isSupabaseConfigured()) return null;

  const url = `${baseUrl()}/rest/v1/${encodeURIComponent(TABLE_NAME)}?select=state,payload,data&id=eq.${encodeURIComponent(ROW_ID)}&limit=1`;
  const res = await fetch(url, {
    method: 'GET',
    headers: authHeaders(true),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Supabase okuma hatası (${res.status})`);
  }

  const rows = await res.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) return null;

  const candidate = row.state || row.payload || row.data || null;
  if (!candidate) return null;

  if (typeof candidate === 'string') {
    try {
      return JSON.parse(candidate);
    } catch (_) {
      return null;
    }
  }
  return candidate;
}

export async function upsertRemoteState(nextState) {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase bağlantısı yapılandırılmamış.');
  }

  const url = `${baseUrl()}/rest/v1/${encodeURIComponent(TABLE_NAME)}?on_conflict=id`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      ...authHeaders(true),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify([
      {
        id: ROW_ID,
        state: nextState,
        updated_at: new Date().toISOString(),
      },
    ]),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Supabase kayıt hatası (${res.status})`);
  }

  return true;
}

export default supabase;
