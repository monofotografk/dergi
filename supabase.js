const SUPABASE_URL = 'https://pthifgmpwhbkodttgcox.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_N543WgUyDwLkIkbnckOlaQ_tYUyuWUS';
export const ALLOWED_ADMIN_UID = '289aff89-1dfe-48bf-89ca-507e3d39fae9';
const SUPABASE_ROW_ID = 'main';

let activeAuthToken = null;
let activeAuthUserId = null;

export function hasAdminSession() {
  return Boolean(activeAuthToken && activeAuthUserId === ALLOWED_ADMIN_UID);
}

function getHeaders(extra = {}) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    ...extra,
  };
  if (activeAuthToken) {
    headers.Authorization = `Bearer ${activeAuthToken}`;
  } else if (!SUPABASE_ANON_KEY.startsWith('sb_publishable_')) {
    headers.Authorization = `Bearer ${SUPABASE_ANON_KEY}`;
  }
  return headers;
}

export async function signInEditor(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload.access_token) {
    throw new Error(payload.msg || payload.error_description || 'Giriş başarısız');
  }

  if (!payload.user || payload.user.id !== ALLOWED_ADMIN_UID) {
    throw new Error('Bu hesap yetkili editör UID değerine sahip değil.');
  }

  activeAuthToken = payload.access_token;
  activeAuthUserId = payload.user.id;
  return payload.user;
}

export async function fetchArchiveFromSupabase() {
  const url = `${SUPABASE_URL}/rest/v1/mono_archive?id=eq.${encodeURIComponent(SUPABASE_ROW_ID)}&select=data`;
  const res = await fetch(url, { headers: getHeaders() });
  if (!res.ok) throw new Error(`Supabase okuma hatası (${res.status})`);
  const rows = await res.json();
  if (Array.isArray(rows) && rows[0]?.data) {
    return rows[0].data;
  }
  return null;
}

export async function pushArchiveToSupabase(archiveState) {
  if (!hasAdminSession()) {
    throw new Error('Yetkili editör oturumu açık değil.');
  }
  const url = `${SUPABASE_URL}/rest/v1/mono_archive?id=eq.${encodeURIComponent(SUPABASE_ROW_ID)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: getHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    }),
    body: JSON.stringify({
      data: archiveState,
      updated_at: new Date().toISOString(),
    }),
  });
  if (!res.ok) throw new Error(`Supabase yazma hatası (${res.status})`);
}
