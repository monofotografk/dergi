import { createClient } from '@supabase/supabase-js';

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

export function isSupabaseConfigured() {
  return Boolean(
    typeof envUrl === 'string' &&
      envUrl.trim().length > 0 &&
      typeof envAnonKey === 'string' &&
      envAnonKey.trim().length > 0
  );
}

export const supabase = isSupabaseConfigured()
  ? createClient(envUrl.trim(), envAnonKey.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export async function getCurrentSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data?.session || null;
}

export function onAuthStateChange(callback) {
  if (!supabase || typeof callback !== 'function') {
    return { data: { subscription: { unsubscribe() {} } } };
  }
  return supabase.auth.onAuthStateChange(callback);
}

export async function signInEditorWithEmail(email, password) {
  if (!supabase) {
    throw new Error('Supabase bağlantısı yapılandırılmamış.');
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function signOutEditor() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function fetchRemoteState() {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select('state, payload, data')
    .eq('id', ROW_ID)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const candidate = data.state || data.payload || data.data || null;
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
  if (!supabase) {
    throw new Error('Supabase bağlantısı yapılandırılmamış.');
  }
  const { error } = await supabase.from(TABLE_NAME).upsert(
    {
      id: ROW_ID,
      state: nextState,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) throw error;
  return true;
}

export default supabase;
