import React, { useEffect, useRef, useState } from 'react';
import { DEFAULT_DATA } from './data/defaultData';
import {
  fetchArchiveFromSupabase,
  hasAdminSession,
  pushArchiveToSupabase,
  signInEditor,
} from './lib/supabase';
import { exhibitionAudio } from './lib/audioEngine';
import LightboxModal from './components/LightboxModal';
import CinemaModal from './components/CinemaModal';
import StudioModal from './components/StudioModal';

const STORAGE_KEY = 'mono_zine_react_v1';

export default function App() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.issues?.length > 0) return parsed;
      }
    } catch (_) {}
    return DEFAULT_DATA;
  });

  const [view, setView] = useState('home');
  const [isPaperMode, setIsPaperMode] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [isCinemaOpen, setIsCinemaOpen] = useState(false);
  const [isEditorUnlocked, setIsEditorUnlocked] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isStudioOpen, setIsStudioOpen] = useState(false);

  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authError, setAuthError] = useState('');

  const logoClicksRef = useRef(0);
  const logoTimerRef = useRef(null);

  useEffect(() => {
    fetchArchiveFromSupabase()
      .then((remote) => {
        if (remote?.issues?.length > 0) {
          setState(remote);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remote));
        }
      })
      .catch((err) => console.warn('Supabase senkronizasyonu atlandı:', err));
  }, []);

  useEffect(() => {
    const handleEditorShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (isEditorUnlocked) {
          setIsStudioOpen(true);
        } else {
          setAuthError('');
          setIsAuthOpen(true);
        }
      }
    };

    window.addEventListener('keydown', handleEditorShortcut);
    return () => window.removeEventListener('keydown', handleEditorShortcut);
  }, [isEditorUnlocked]);

  const activeIssue =
    state.issues.find((iss) => iss.id === state.activeIssueId) || state.issues[0];

  const slides = (activeIssue?.chapter?.photos || []).map((p) => ({
    ...p,
    chapterCode: activeIssue.chapter.code,
    chapterTitle: activeIssue.chapter.title,
  }));

  const handleUpdateState = async (nextState) => {
    setState(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (_) {}
    if (hasAdminSession()) {
      try {
        await pushArchiveToSupabase(nextState);
      } catch (err) {
        alert('Supabase kaydı başarısız: ' + err.message);
      }
    }
  };

  const handleOpenIssue = (issueId) => {
    setState((prev) => ({ ...prev, activeIssueId: issueId }));
    setView('issue');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCinema = () => {
    exhibitionAudio.unlockOnUserGesture();
    setIsCinemaOpen(true);
  };

  const handleToggleTheme = () => {
    const next = !isPaperMode;
    setIsPaperMode(next);
    document.documentElement.classList.toggle('paper-mode', next);
  };

  const handleLogoClick = () => {
    logoClicksRef.current += 1;
    clearTimeout(logoTimerRef.current);
    logoTimerRef.current = setTimeout(() => {
      logoClicksRef.current = 0;
    }, 1800);

    if (logoClicksRef.current >= 5) {
      logoClicksRef.current = 0;
      if (isEditorUnlocked) {
        setIsStudioOpen(true);
      } else {
        setAuthError('');
        setIsAuthOpen(true);
      }
    } else if (logoClicksRef.current === 1 && view !== 'home') {
      setView('home');
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      await signInEditor(authEmail, authPass);
      setIsEditorUnlocked(true);
      setIsAuthOpen(false);
      setIsStudioOpen(true);
    } catch (err) {
      setAuthError(err.message || 'Giriş yapılamadı.');
    }
  };

  return (
    <>
      <div className="grain-overlay" />

      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-300"
        style={{
          borderColor: 'var(--border-color)',
          backgroundColor: 'color-mix(in srgb, var(--bg-color) 88%, transparent)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLogoClick}
              className="group flex items-center focus:outline-none select-none"
              aria-label="MONO Logo"
            >
              <svg
                className="h-8 sm:h-9 w-auto transition-transform duration-300 group-hover:scale-[1.02]"
                viewBox="0 0 360 155"
                fill="none"
              >
                <path d="M12 45 H38 V66 H48 V45 H74 V125 H48 V95 H38 V125 H12 V45 Z" fill="currentColor" />
                <path fillRule="evenodd" clipRule="evenodd" d="M88 45 H150 V125 H88 V45 Z M112 68 V102 H126 V68 H112 Z" fill="currentColor" />
                <path d="M164 45 H192 V63 H204 V83 H216 V103 H226 V45 H252 V125 H224 V107 H212 V87 H200 V67 H190 V125 H164 V45 Z" fill="currentColor" />
                <path d="M282 22 H294 V28 H298 V34 H306 V28 H310 V22 H322 V30 H314 V36 H320 V45 H284 V36 H290 V30 H282 V22 Z" fill="currentColor" />
                <path fillRule="evenodd" clipRule="evenodd" d="M266 45 H338 V125 H266 V45 Z M295 68 V102 H309 V68 H295 Z" fill="currentColor" />
                <rect x="12" y="138" width="96" height="4" fill="currentColor" />
                <rect x="112" y="138" width="226" height="4" fill="currentColor" />
              </svg>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {view === 'issue' && (
              <button
                type="button"
                onClick={() => setView('home')}
                className="px-2.5 sm:px-3 py-1.5 text-xs font-mono uppercase tracking-wider stencil-border hover:opacity-80 transition"
              >
                ← ANA SAYFA
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleTheme}
              className="px-2.5 sm:px-3 py-1.5 text-xs font-mono uppercase tracking-wider stencil-border hover:opacity-80 transition flex items-center gap-1.5"
            >
              <span className="w-2 h-2 rounded-full bg-current inline-block" />
              <span className="hidden sm:inline">
                {isPaperMode ? 'KARANLIK ODA' : 'BASKI KAĞIDI'}
              </span>
            </button>

            {view === 'issue' && (
              <button
                type="button"
                onClick={handleStartCinema}
                className="px-3.5 sm:px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-widest bg-white text-black hover:invert transition flex items-center gap-1.5 border border-current"
              >
                <span>▶ İZLE</span>
              </button>
            )}

            {isEditorUnlocked && (
              <button
                type="button"
                onClick={() => setIsStudioOpen(true)}
                className="px-3 py-1.5 text-xs font-mono font-bold uppercase bg-amber-400 text-black"
              >
                + STÜDYO
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        {view === 'home' ? (
          <div className="space-y-14">
            <section className="pt-10 sm:pt-16 pb-12 border-b" style={{ borderColor: 'var(--border-color)' }}>
              <div className="max-w-4xl space-y-6">
                <div className="inline-flex items-center gap-3 px-3 py-1 stencil-border font-mono text-xs uppercase tracking-[0.2em]">
                  <span>MONO FOTOĞRAFÇILIK KULÜBÜ</span>
                  <span>•</span>
                  <span>DİJİTAL YAYIN ARŞİVİ</span>
                </div>
                <h1 className="font-display text-6xl sm:text-8xl md:text-9xl uppercase leading-[0.88] tracking-tight">
                  MONO'NUN HAFIZASI
                </h1>
                <p className="font-graffiti text-3xl sm:text-4xl -rotate-1 opacity-85">
                  "Bizim için her fotoğraf, dünyayı algılayışımızın benzersiz bir monotipidir!"
                </p>
              </div>
            </section>

            <section className="space-y-8">
              <div className="flex items-end justify-between border-b pb-4" style={{ borderColor: 'var(--border-color)' }}>
                <div>
                  <span className="font-mono text-xs uppercase tracking-[0.25em] opacity-60">KRONOLOJİK SEÇKİ</span>
                  <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-tight mt-1">DERGİ SAYILARI</h2>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {state.issues.map((iss) => (
                  <article
                    key={iss.id}
                    onClick={() => handleOpenIssue(iss.id)}
                    className="issue-card group relative p-4 sm:p-5 stencil-border cursor-pointer transition-all duration-300 hover:-translate-y-1"
                    style={{ backgroundColor: 'var(--card-bg)' }}
                  >
                    <div className="tape-strip w-20 h-5 absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-2 z-10" />
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase opacity-70 mb-3">
                      <span className="font-bold">{iss.meta.issueNumber}</span>
                      <span>{iss.meta.issueDate}</span>
                    </div>
                    <div className="aspect-[4/5] overflow-hidden bg-black relative mb-4">
                      <img src={iss.meta.coverImage} alt={iss.meta.coverTitle} className="w-full h-full object-cover darkroom-photo" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex flex-col justify-end p-4 text-white">
                        <span className="font-mono text-[10px] uppercase tracking-widest text-white/75">
                          {iss.chapter.photos.length} KARE SEÇKİSİ
                        </span>
                        <h3 className="font-display text-4xl sm:text-5xl uppercase leading-none mt-1">
                          {iss.meta.coverTitle}
                        </h3>
                      </div>
                    </div>
                    <p className="font-graffiti text-2xl opacity-80">{iss.meta.graffitiTagline}</p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <div>
            <section className="pt-10 sm:pt-14 pb-16 border-b" style={{ borderColor: 'var(--border-color)' }}>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
                <div className="lg:col-span-7 space-y-6">
                  <div className="inline-flex items-center gap-3 px-3 py-1 stencil-border font-mono text-xs uppercase tracking-[0.2em]">
                    <span>{activeIssue.meta.issueNumber}</span>
                    <span>•</span>
                    <span>{activeIssue.meta.issueDate}</span>
                  </div>
                  <h1 className="font-display text-7xl sm:text-8xl md:text-9xl uppercase leading-[0.88] tracking-tight">
                    {activeIssue.meta.coverTitle}
                  </h1>
                  <p className="font-graffiti text-3xl sm:text-4xl -rotate-2 opacity-80">
                    {activeIssue.meta.graffitiTagline}
                  </p>
                  <p className="font-serif text-xl sm:text-2xl leading-relaxed opacity-85 max-w-2xl">
                    {activeIssue.meta.manifesto}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <button
                      type="button"
                      onClick={handleStartCinema}
                      className="px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest border border-current hover:bg-white hover:text-black transition"
                    >
                      ▶ BÖLÜMÜ İZLE
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="relative p-3 sm:p-4 stencil-border" style={{ backgroundColor: 'var(--card-bg)' }}>
                    <div className="aspect-[4/5] overflow-hidden bg-black relative">
                      <img src={activeIssue.meta.coverImage} alt="Kapak" className="w-full h-full object-cover darkroom-photo" />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="pt-14 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
                {slides.map((photo, idx) => (
                  <article
                    key={photo.id}
                    className="photo-card group relative p-3 sm:p-5 stencil-border"
                    style={{ backgroundColor: 'var(--card-bg)' }}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] opacity-60 mb-3">
                      <span>KARE #{photo.chapterCode}-{String(idx + 1).padStart(2, '0')}</span>
                      <span>{photo.exif || '35MM'}</span>
                    </div>
                    <div
                      onClick={() => setLightboxPhoto(photo)}
                      className="aspect-[4/3] overflow-hidden bg-black cursor-pointer relative"
                    >
                      <img src={photo.image} alt={photo.title} className="w-full h-full object-cover darkroom-photo" />
                    </div>
                    <div className="pt-4 space-y-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-2xl sm:text-3xl uppercase">{photo.title}</h3>
                        <span className="font-mono text-[11px] uppercase opacity-65">{photo.author}</span>
                      </div>
                      <p className="font-serif text-lg leading-snug opacity-85">{photo.story}</p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      <LightboxModal photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
      <CinemaModal
        isOpen={isCinemaOpen}
        slides={slides}
        musicUrl={activeIssue?.meta?.musicUrl}
        onClose={() => setIsCinemaOpen(false)}
      />
      <StudioModal
        isOpen={isStudioOpen}
        onClose={() => setIsStudioOpen(false)}
        state={state}
        activeIssue={activeIssue}
        onUpdateState={handleUpdateState}
        onSelectIssue={handleOpenIssue}
      />

      {isAuthOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 text-white flex items-center justify-center p-4">
          <div className="max-w-md w-full border border-white/25 bg-neutral-950 p-6 space-y-4">
            <div className="flex justify-between items-center">
              <span className="font-mono text-xs text-amber-400">EDİTÖR ERİŞİMİ</span>
              <button type="button" onClick={() => setIsAuthOpen(false)}>✕</button>
            </div>
            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <input
                type="email"
                required
                placeholder="Editör E-posta"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-sm"
              />
              <input
                type="password"
                required
                placeholder="Parola"
                value={authPass}
                onChange={(e) => setAuthPass(e.target.value)}
                className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-sm"
              />
              {authError && <p className="text-xs font-mono text-red-400">{authError}</p>}
              <button type="submit" className="w-full py-2.5 bg-amber-400 text-black font-mono text-xs font-bold uppercase">
                STÜDYOYU AÇ
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
