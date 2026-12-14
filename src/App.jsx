import React, { useEffect, useMemo, useState } from 'react';
import { DEFAULT_DATA } from './data/defaultData';
import { loadState, saveState, exportStandaloneHtml } from './lib/storage';
import {
  supabase,
  isSupabaseConfigured,
  fetchRemoteState,
  upsertRemoteState,
  signInEditorWithEmail,
  signOutEditor,
  getCurrentSession,
  onAuthStateChange,
} from './lib/supabase';
import { exhibitionAudio } from './lib/audioEngine';
import CinemaModal from './components/CinemaModal';
import StudioModal from './components/StudioModal';

const WRITE_LOCK_STORAGE_KEY = 'mono_studio_write_enabled_v1';

function getSortedIssues(issues) {
  return [...(issues || [])].sort((a, b) => {
    const numA = parseInt(a.code || ((a.meta && a.meta.issueNumber) || '').replace(/\D+/g, ''), 10);
    const numB = parseInt(b.code || ((b.meta && b.meta.issueNumber) || '').replace(/\D+/g, ''), 10);
    if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    return 0;
  });
}

function getInitialWriteLock() {
  try {
    const saved = localStorage.getItem(WRITE_LOCK_STORAGE_KEY);
    if (saved === null) return true;
    return saved === 'true';
  } catch (_) {
    return true;
  }
}

export default function App() {
  const [state, setState] = useState(() => loadState());
  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [session, setSession] = useState(null);
  const [syncStatus, setSyncStatus] = useState(() =>
    isSupabaseConfigured() ? 'Supabase kontrol ediliyor...' : 'Yerel mod'
  );
  const [studioWriteEnabled, setStudioWriteEnabled] = useState(() => getInitialWriteLock());

  const handleToggleWriteLock = (nextEnabled) => {
    const val = Boolean(nextEnabled);
    setStudioWriteEnabled(val);
    try {
      localStorage.setItem(WRITE_LOCK_STORAGE_KEY, String(val));
    } catch (_) {}
  };

  useEffect(() => {
    let mounted = true;

    async function initAuthAndSync() {
      if (!isSupabaseConfigured() || !supabase) {
        if (mounted) setSyncStatus('Yerel mod (Supabase yapılandırılmamış)');
        return;
      }

      try {
        const currentSession = await getCurrentSession();
        if (mounted) {
          setSession(currentSession);
        }
      } catch (_) {}

      try {
        const remote = await fetchRemoteState();
        if (mounted && remote && Array.isArray(remote.issues) && remote.issues.length > 0) {
          setState(remote);
          saveState(remote);
          setSyncStatus('Supabase senkronize');
        } else if (mounted) {
          setSyncStatus('Supabase hazır (ilk kayıt bekleniyor)');
        }
      } catch (err) {
        if (mounted) {
          setSyncStatus('Yerel önbellek aktif (okuma hatası)');
        }
      }
    }

    initAuthAndSync();

    let subscription = null;
    if (isSupabaseConfigured() && supabase) {
      const { data } = onAuthStateChange((_event, nextSession) => {
        if (mounted) {
          setSession(nextSession);
        }
      });
      subscription = data?.subscription || null;
    }

    return () => {
      mounted = false;
      if (subscription && typeof subscription.unsubscribe === 'function') {
        subscription.unsubscribe();
      }
    };
  }, []);

  const sortedIssues = useMemo(() => getSortedIssues(state.issues), [state.issues]);

  const activeIssue = useMemo(() => {
    const found = (state.issues || []).find((i) => i.id === state.activeIssueId);
    return found || sortedIssues[0] || DEFAULT_DATA.issues[0];
  }, [state.issues, state.activeIssueId, sortedIssues]);

  const meta = activeIssue.meta || {};
  const chapter = activeIssue.chapter || {
    id: 'ch-01-esnaf',
    code: '01',
    title: 'ESNAF',
    subtitle: '',
    photos: [],
  };
  const photos = chapter.photos || [];

  const cinemaSlides = useMemo(() => {
    return photos.map((p) => ({
      id: p.id,
      title: p.title,
      author: p.author,
      exif: p.exif,
      story: p.story,
      image: p.image,
      chapterCode: chapter.code || activeIssue.code || '01',
      chapterTitle: chapter.title || meta.coverTitle || '',
    }));
  }, [photos, chapter, activeIssue.code, meta.coverTitle]);

  const handleUpdateState = async (nextState) => {
    setState(nextState);
    saveState(nextState);

    if (!isSupabaseConfigured() || !supabase) {
      return;
    }

    if (!studioWriteEnabled) {
      setSyncStatus('Yazma kilitli (yalnızca yerel kaydedildi)');
      return;
    }

    try {
      let activeSession = session || (await getCurrentSession());
      if (!activeSession) {
        setSyncStatus('Supabase oturumu yok (401 riski)');
        alert('Supabase kaydı başarısız: Lütfen önce editör e-postası ve şifresi ile Supabase girişi yapın.');
        return;
      }

      await upsertRemoteState(nextState);
      setSyncStatus('Supabase kaydedildi');
    } catch (err) {
      const msg = err?.message || String(err);
      setSyncStatus('Supabase yazma hatası');
      alert(`Supabase kaydı başarısız: ${msg}`);
    }
  };

  const handleSelectIssue = (issueId) => {
    const next = {
      ...state,
      activeIssueId: issueId,
    };
    setState(next);
    saveState(next);
  };

  const handleOpenCinema = async () => {
    exhibitionAudio.unlockOnUserGesture();
    setCinemaOpen(true);
    await exhibitionAudio.playTrack(meta.musicUrl || '');
  };

  const handleOpenStudioClick = async () => {
    exhibitionAudio.unlockOnUserGesture();
    if (!isSupabaseConfigured() || !supabase) {
      setStudioOpen(true);
      return;
    }

    const currentSession = session || (await getCurrentSession());
    if (currentSession) {
      setSession(currentSession);
      setStudioOpen(true);
    } else {
      setAuthError('');
      setAuthModalOpen(true);
    }
  };

  const handleAuthLogin = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const data = await signInEditorWithEmail(authEmail.trim(), authPassword);
      setSession(data?.session || null);
      setAuthModalOpen(false);
      setAuthPassword('');
      setStudioOpen(true);
    } catch (err) {
      setAuthError(err?.message || 'Giriş başarısız oldu.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutEditor();
      setSession(null);
      setStudioOpen(false);
    } catch (_) {}
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-amber-400 selection:text-black">
      <header className="sticky top-0 z-30 border-b border-white/15 bg-black/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href="#top"
              className="font-display text-2xl sm:text-3xl tracking-wider uppercase text-white hover:text-amber-400 transition"
            >
              MONO
            </a>
            <span className="hidden sm:inline-block h-4 w-px bg-white/20" />
            <span className="font-mono text-[11px] uppercase tracking-widest text-amber-300">
              {meta.issueNumber} • {meta.issueDate}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span className="hidden md:inline-block font-mono text-[10px] uppercase tracking-wider px-2.5 py-1 border border-white/15 text-white/65">
              {syncStatus}
            </span>

            <button
              type="button"
              onClick={handleOpenCinema}
              className="px-3.5 py-1.5 bg-amber-400 text-black font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300 transition"
            >
              ▶ İZLE
            </button>

            <button
              type="button"
              onClick={handleOpenStudioClick}
              className="px-3.5 py-1.5 border border-white/25 font-mono text-xs uppercase tracking-wider hover:border-amber-400 hover:text-amber-300 transition"
            >
              STÜDYO
            </button>

            {session && (
              <button
                type="button"
                onClick={handleSignOut}
                className="px-2.5 py-1.5 border border-red-500/40 text-red-400 font-mono text-[11px] uppercase hover:bg-red-500 hover:text-white transition"
              >
                ÇIKIŞ
              </button>
            )}
          </div>
        </div>

        {sortedIssues.length > 1 && (
          <div className="border-t border-white/10 bg-neutral-950/90">
            <div className="max-w-7xl mx-auto px-4 sm:px-8 py-2 flex items-center gap-2 overflow-x-auto">
              <span className="font-mono text-[10px] uppercase text-white/45 shrink-0 mr-1">
                SAYILAR:
              </span>
              {sortedIssues.map((iss) => {
                const isSelected = iss.id === activeIssue.id;
                return (
                  <button
                    key={iss.id}
                    type="button"
                    onClick={() => handleSelectIssue(iss.id)}
                    className={`px-3 py-1 font-mono text-[11px] uppercase tracking-wider border transition shrink-0 ${
                      isSelected
                        ? 'border-amber-400 bg-amber-400 text-black font-bold'
                        : 'border-white/15 text-white/70 hover:border-white/40 hover:text-white'
                    }`}
                  >
                    {iss.meta?.issueNumber || `SAYI ${iss.code}`} — {iss.meta?.coverTitle || ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      <main id="top" className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-14 space-y-14">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center border-b border-white/15 pb-12">
          <div className="lg:col-span-6 space-y-5">
            <div className="font-mono text-xs uppercase tracking-[0.25em] text-amber-400">
              {meta.issueNumber} // {meta.issueDate}
            </div>
            <h1 className="font-display text-5xl sm:text-7xl uppercase leading-[0.95] tracking-tight">
              {meta.coverTitle}
            </h1>
            {meta.graffitiTagline && (
              <p className="font-mono text-xs sm:text-sm text-amber-200/90 tracking-wide">
                {meta.graffitiTagline}
              </p>
            )}
            {meta.manifesto && (
              <p className="font-serif text-lg sm:text-xl text-white/80 leading-relaxed max-w-xl">
                {meta.manifesto}
              </p>
            )}
            <div className="pt-2 flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={handleOpenCinema}
                className="px-5 py-2.5 bg-white text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-amber-400 transition"
              >
                SERGİYİ İZLE ({photos.length} KARE)
              </button>
              <a
                href="#secki"
                className="px-5 py-2.5 border border-white/25 font-mono text-xs uppercase tracking-widest hover:border-white transition"
              >
                SEÇKİYE GİT ↓
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="border border-white/20 bg-neutral-950 overflow-hidden shadow-2xl">
              {meta.coverImage && (
                <img
                  src={meta.coverImage}
                  alt={meta.coverTitle || 'Kapak'}
                  className="w-full max-h-[70vh] object-cover darkroom-photo"
                />
              )}
            </div>
          </div>
        </section>

        <section id="secki" className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/15 pb-4">
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-amber-400">
                BÖLÜM {chapter.code || activeIssue.code || '01'}
              </div>
              <h2 className="font-display text-3xl sm:text-5xl uppercase tracking-tight mt-1">
                {chapter.title || meta.coverTitle}
              </h2>
            </div>
            <div className="font-mono text-xs text-white/55 uppercase">
              TOPLAM {photos.length} KARE
            </div>
          </div>

          {photos.length === 0 ? (
            <div className="p-10 border border-white/15 bg-neutral-950 text-center font-mono text-xs uppercase text-white/60">
              Bu sayıda henüz fotoğraf bulunmuyor. Stüdyo üzerinden yeni kare ekleyebilirsiniz.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {photos.map((photo, index) => (
                <article
                  key={photo.id || index}
                  className="border border-white/15 bg-neutral-950 flex flex-col overflow-hidden group"
                >
                  <div className="aspect-[4/3] bg-black overflow-hidden border-b border-white/10">
                    <img
                      src={photo.image}
                      alt={photo.title || ''}
                      className="w-full h-full object-cover darkroom-photo group-hover:scale-[1.02] transition duration-500"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="font-mono text-[10px] uppercase tracking-widest text-amber-400">
                        KARE #{String(index + 1).padStart(2, '0')}
                      </div>
                      <h3 className="font-display text-2xl uppercase leading-tight">
                        {photo.title}
                      </h3>
                      <p className="font-serif text-base text-white/80 leading-relaxed">
                        {photo.story}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 font-mono text-[11px] text-white/60">
                      <span className="truncate">{photo.author}</span>
                      {photo.exif && <span className="text-white/45 shrink-0">{photo.exif}</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-white/15 bg-neutral-950 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 font-mono text-xs text-white/55">
          <div>MONO FOTOĞRAFÇILIK KULÜBÜ // {meta.issueNumber}</div>
          <div>{meta.contactCode || '#MN-ARŞİV'}</div>
        </div>
      </footer>

      <CinemaModal
        isOpen={cinemaOpen}
        slides={cinemaSlides}
        musicUrl={meta.musicUrl || ''}
        onClose={() => setCinemaOpen(false)}
      />

      <StudioModal
        isOpen={studioOpen}
        onClose={() => setStudioOpen(false)}
        state={state}
        activeIssue={activeIssue}
        onUpdateState={handleUpdateState}
        onSelectIssue={handleSelectIssue}
        onToggleWriteLock={handleToggleWriteLock}
        onExportHtml={() => exportStandaloneHtml(state)}
      />

      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="max-w-md w-full border border-white/25 bg-neutral-950 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-amber-400">
                EDİTÖR GİRİŞİ
              </h3>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="font-mono text-xs text-white/60 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAuthLogin} className="space-y-4">
              <div>
                <label className="block font-mono text-[11px] uppercase text-white/70 mb-1">
                  E-POSTA
                </label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block font-mono text-[11px] uppercase text-white/70 mb-1">
                  ŞİFRE
                </label>
                <input
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              {authError && (
                <div className="p-2.5 border border-red-500/50 bg-red-500/10 font-mono text-[11px] text-red-300">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 bg-amber-400 text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-amber-300 disabled:opacity-50 transition"
              >
                {authLoading ? 'GİRİŞ YAPILIYOR...' : 'GİRİŞ YAP'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
