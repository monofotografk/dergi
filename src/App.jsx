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

const STORAGE_KEY = 'mono_zine_single_chapter_v14';

function normalizeIssue(iss) {
  const clone = JSON.parse(JSON.stringify(iss || {}));
  if (!clone.chapter && Array.isArray(clone.chapters)) {
    const mergedPhotos = clone.chapters.flatMap((c) => c.photos || []);
    clone.chapter = {
      id: `ch-${clone.code || '01'}-main`,
      code: clone.code || '01',
      title: (clone.meta && clone.meta.coverTitle) || 'ESNAF',
      subtitle: (clone.chapters[0] && clone.chapters[0].subtitle) || 'Seçki bölümü',
      photos: mergedPhotos,
    };
    delete clone.chapters;
  }
  if (!clone.chapter) {
    clone.chapter = {
      id: `ch-${clone.code || '01'}-main`,
      code: clone.code || '01',
      title: (clone.meta && clone.meta.coverTitle) || 'ESNAF',
      subtitle: 'Seçki bölümü',
      photos: [],
    };
  }
  if (!Array.isArray(clone.chapter.photos)) {
    clone.chapter.photos = [];
  }
  if (!clone.meta) clone.meta = {};
  if (typeof clone.meta.musicUrl !== 'string') clone.meta.musicUrl = '';
  if (typeof clone.meta.musicName !== 'string') clone.meta.musicName = '';
  return clone;
}

function normalizeArchiveState(rawState) {
  const base =
    rawState && Array.isArray(rawState.issues) && rawState.issues.length > 0
      ? JSON.parse(JSON.stringify(rawState))
      : JSON.parse(JSON.stringify(DEFAULT_DATA));

  base.issues = base.issues.map(normalizeIssue);
  if (!base.activeIssueId) {
    base.activeIssueId = base.issues[0].id;
  }
  if (typeof base.editorPassword !== 'string') {
    base.editorPassword = '';
  }
  if (typeof base.studioWriteEnabled !== 'boolean') {
    base.studioWriteEnabled = false;
  }
  return base;
}

function getSortedIssues(issues) {
  return [...(issues || [])].sort((a, b) => {
    const numA = parseInt(a.code || (a.meta && a.meta.issueNumber || '').replace(/\D+/g, ''), 10);
    const numB = parseInt(b.code || (b.meta && b.meta.issueNumber || '').replace(/\D+/g, ''), 10);
    if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    return 0;
  });
}

export default function App() {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.issues) && parsed.issues.length > 0) {
          return normalizeArchiveState(parsed);
        }
      }
    } catch (_) {}
    return normalizeArchiveState(DEFAULT_DATA);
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
        if (remote && Array.isArray(remote.issues) && remote.issues.length > 0) {
          const normalizedRemote = normalizeArchiveState(remote);
          setState(normalizedRemote);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedRemote));
          } catch (_) {}
        }
      })
      .catch((err) => console.warn('Supabase senkronizasyonu atlandı:', err));
  }, []);

  useEffect(() => {
    const handleEditorShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        if (isEditorUnlocked && hasAdminSession()) {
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

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('edit') === '1') {
      const timer = setTimeout(() => {
        setAuthError('');
        setIsAuthOpen(true);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, []);

  const sortedIssues = getSortedIssues(state.issues);
  const activeIssue = normalizeIssue(
    state.issues.find((iss) => iss.id === state.activeIssueId) || state.issues[0]
  );
  const meta = activeIssue.meta || {};
  const chapter = activeIssue.chapter || { code: '01', title: 'ESNAF', subtitle: '', photos: [] };

  useEffect(() => {
    if (view === 'home') {
      document.title = 'MONO — Dijital Fotoğraf Dergisi | Sayı Arşivi';
    } else {
      document.title = `MONO — ${meta.issueNumber || 'SAYI 01'}: ${meta.coverTitle || 'ESNAF'} | Dijital Fotoğraf Dergisi`;
    }
  }, [view, meta.issueNumber, meta.coverTitle]);

  const slides = (chapter.photos || []).map((p) => ({
    ...p,
    chapterCode: chapter.code,
    chapterTitle: chapter.title,
  }));

  const handleUpdateState = async (nextState) => {
    const normalizedNext = normalizeArchiveState(nextState);
    setState(normalizedNext);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedNext));
    } catch (e) {
      console.warn('Yerel depolama sınırına ulaşıldı:', e);
      alert(
        'Tarayıcı yerel depolama alanı (localStorage) doldu! Veri kaybını önlemek için "YAYINLA (index.html İNDİR)" butonuyla güncel yedeğinizi indirmeniz önerilir.'
      );
    }
    if (hasAdminSession()) {
      try {
        await pushArchiveToSupabase(normalizedNext);
      } catch (err) {
        alert('Supabase kaydı başarısız: ' + err.message);
      }
    }
  };

  const handleToggleWriteLock = async (enabled) => {
    const prev = Boolean(state.studioWriteEnabled);
    const nextState = normalizeArchiveState({
      ...state,
      studioWriteEnabled: Boolean(enabled),
    });
    setState(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (_) {}

    if (hasAdminSession()) {
      try {
        await pushArchiveToSupabase(nextState);
      } catch (err) {
        const reverted = normalizeArchiveState({
          ...nextState,
          studioWriteEnabled: prev,
        });
        setState(reverted);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(reverted));
        } catch (_) {}
        alert('Supabase yazma kilidi güncellenemedi: ' + err.message);
      }
    }
  };

  const handleExportHtml = () => {
    const serializedState = JSON.stringify(state, null, 2).replace(/<\//g, '<\\/');
    const sourceHtml = document.documentElement.outerHTML;
    const hasEmbeddedScript = /<script id="mono-embedded-data" type="application\/json">[\s\S]*?<\/script>/.test(
      sourceHtml
    );
    const updatedHtml = hasEmbeddedScript
      ? sourceHtml.replace(
          /<script id="mono-embedded-data" type="application\/json">[\s\S]*?<\/script>/,
          `<script id="mono-embedded-data" type="application/json">\n${serializedState}\n  </script>`
        )
      : sourceHtml.replace(
          '</body>',
          `<script id="mono-embedded-data" type="application/json">\n${serializedState}\n  </script>\n</body>`
        );
    const finalHtml = '<!DOCTYPE html>\n' + updatedHtml;
    const blob = new Blob([finalHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleOpenIssue = (issueId) => {
    const nextState = { ...state, activeIssueId: issueId };
    setState(nextState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (_) {}
    setView('issue');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenHome = () => {
    setView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCinema = () => {
    exhibitionAudio.unlockOnUserGesture();
    if (!slides.length) {
      alert('Bu bölümde henüz izlenecek fotoğraf bulunmuyor.');
      return;
    }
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
      if (isEditorUnlocked && hasAdminSession()) {
        setIsStudioOpen(true);
      } else {
        setAuthError('');
        setIsAuthOpen(true);
      }
    } else if (logoClicksRef.current === 1 && view !== 'home') {
      handleOpenHome();
    }
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      await signInEditor(authEmail, authPass);
      setIsEditorUnlocked(true);
      setIsAuthOpen(false);
      try {
        const remote = await fetchArchiveFromSupabase();
        if (remote && Array.isArray(remote.issues) && remote.issues.length > 0) {
          const normalizedRemote = normalizeArchiveState(remote);
          setState(normalizedRemote);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedRemote));
        }
      } catch (_) {}
      setIsStudioOpen(true);
    } catch (err) {
      setAuthError(err.message || 'Hatalı e-posta veya parola. Tekrar deneyin.');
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              id="logoTrigger"
              type="button"
              onClick={handleLogoClick}
              title="MONO Fotoğrafçılık Kulübü"
              className="group flex items-center focus:outline-none select-none"
              aria-label="MONO Logo"
            >
              <svg
                className="h-8 sm:h-9 w-auto transition-transform duration-300 group-hover:scale-[1.02]"
                viewBox="0 0 360 155"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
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

            <div
              className="hidden md:flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest opacity-60 border-l pl-4"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <span>DİJİTAL FOTOĞRAF DERGİSİ</span>
              <span>//</span>
              <span>
                {view === 'home' ? 'SAYI ARŞİVİ' : `${meta.issueNumber}: ${meta.coverTitle}`}
              </span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2 font-mono text-xs uppercase tracking-widest opacity-75">
            <span>{view === 'home' ? 'ARŞİV //' : 'BÖLÜM //'}</span>
            <strong>{view === 'home' ? `${sortedIssues.length} SAYI` : chapter.title}</strong>
          </div>

          <div className="flex items-center gap-2">
            {view === 'issue' && (
              <button
                type="button"
                onClick={handleOpenHome}
                className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider stencil-border hover:opacity-80 transition flex items-center gap-1.5"
                title="Ana Sayfa / Sayı Arşivi"
              >
                <span>← ANA SAYFA</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleTheme}
              className="px-2.5 sm:px-3 py-1.5 text-xs font-mono uppercase tracking-wider stencil-border hover:opacity-80 transition flex items-center gap-1.5"
              title="Karanlık Oda / Baskı Kağıdı Görünümü"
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
                className="px-3.5 sm:px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-widest bg-white text-black hover:invert transition flex items-center gap-2 border border-current"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
                <span>İZLE</span>
              </button>
            )}

            {isEditorUnlocked && (
              <button
                type="button"
                onClick={() => setIsStudioOpen(true)}
                className="px-3 py-1.5 text-xs font-mono font-bold uppercase tracking-wider bg-amber-400 text-black hover:bg-amber-300 transition flex items-center gap-1.5"
              >
                <span>+ STÜDYO</span>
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

                <p className="font-serif text-xl sm:text-2xl leading-relaxed opacity-85 max-w-2xl">
                  MONO Fotoğrafçılık Kulübü'nün tematik dijital fotoğraf seçkilerine hoş geldiniz. Aşağıdaki arşivden incelemek istediğiniz sayıyı seçerek sergiye ve hikâyelere adım atabilirsiniz.
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-4 font-mono text-xs uppercase tracking-widest opacity-75">
                  <span>
                    YAYIMLANAN SAYI: <strong>{sortedIssues.length}</strong>
                  </span>
                  <span>•</span>
                  <a href="#issuesArchiveGrid" className="underline hover:opacity-100">
                    SAYILARI KEŞFET ↓
                  </a>
                </div>
              </div>
            </section>

            <section id="issuesArchiveGrid" className="space-y-8">
              <div
                className="flex flex-wrap items-end justify-between gap-4 border-b pb-4"
                style={{ borderColor: 'var(--border-color)' }}
              >
                <div>
                  <span className="font-mono text-xs uppercase tracking-[0.25em] opacity-60">KRONOLOJİK SEÇKİ</span>
                  <h2 className="font-display text-4xl sm:text-5xl uppercase tracking-tight mt-1">DERGİ SAYILARI</h2>
                </div>
                <span className="font-mono text-xs uppercase opacity-65">BİR SAYI SEÇİNİZ</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {sortedIssues.map((iss, idx) => {
                  const norm = normalizeIssue(iss);
                  const issMeta = norm.meta;
                  const photoCount =
                    norm.chapter && norm.chapter.photos ? norm.chapter.photos.length : 0;
                  const rotationClass = idx % 2 === 0 ? '-rotate-[0.35deg]' : 'rotate-[0.35deg]';

                  return (
                    <article
                      key={norm.id}
                      onClick={() => handleOpenIssue(norm.id)}
                      className={`issue-card group relative p-4 sm:p-5 stencil-border cursor-pointer transition-all duration-300 hover:-translate-y-1 ${rotationClass}`}
                      style={{ backgroundColor: 'var(--card-bg)' }}
                    >
                      <div className="tape-strip w-20 h-5 absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-2 z-10" />
                      <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-wider opacity-70 mb-3">
                        <span className="font-bold">{issMeta.issueNumber}</span>
                        <span>{issMeta.issueDate}</span>
                      </div>

                      <div className="aspect-[4/5] overflow-hidden bg-black relative mb-4">
                        <img
                          src={issMeta.coverImage}
                          alt={issMeta.coverTitle}
                          loading="lazy"
                          className="w-full h-full object-cover darkroom-photo"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent flex flex-col justify-end p-4 text-white">
                          <span className="font-mono text-[10px] uppercase tracking-widest text-white/75">
                            {photoCount} KARE SEÇKİSİ
                          </span>
                          <h3 className="font-display text-4xl sm:text-5xl uppercase tracking-tight leading-none mt-1">
                            {issMeta.coverTitle}
                          </h3>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <p className="font-graffiti text-2xl opacity-80 leading-tight">
                          {issMeta.graffitiTagline || ''}
                        </p>
                        <p className="font-serif text-base leading-snug opacity-80 line-clamp-3">
                          {issMeta.manifesto || ''}
                        </p>
                        <div
                          className="pt-2 border-t flex items-center justify-between font-mono text-xs uppercase tracking-wider"
                          style={{ borderColor: 'var(--border-color)' }}
                        >
                          <span className="opacity-65">{issMeta.contactCode || `#MN-${norm.code}`}</span>
                          <span className="font-bold group-hover:underline">SAYIYI AÇ →</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          <div>
            <section
              className="pt-6 pb-4 border-b flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleOpenHome}
                  className="px-2.5 py-1 font-mono text-xs uppercase tracking-wider stencil-border hover:bg-white hover:text-black transition"
                >
                  ← TÜM SAYILAR
                </button>
                <span className="font-mono text-[11px] uppercase tracking-widest opacity-60 mx-1">
                  SAYI GEÇİŞİ:
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {sortedIssues.map((iss) => {
                    const isCurrent = iss.id === activeIssue.id;
                    return (
                      <button
                        key={iss.id}
                        type="button"
                        onClick={() => handleOpenIssue(iss.id)}
                        className={`px-3 py-1 font-mono text-xs uppercase tracking-wider transition border ${
                          isCurrent
                            ? 'bg-white text-black border-white font-bold'
                            : 'stencil-border opacity-70 hover:opacity-100'
                        }`}
                      >
                        {iss.meta.issueNumber} // {iss.meta.coverTitle}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="font-mono text-[11px] uppercase tracking-wider opacity-60">
                ARŞİV TOPLAMI: <strong>{sortedIssues.length}</strong> SAYI
              </div>
            </section>

            <section className="pt-10 sm:pt-14 pb-16 border-b" style={{ borderColor: 'var(--border-color)' }}>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
                <div className="lg:col-span-7 space-y-6">
                  <div className="inline-flex items-center gap-3 px-3 py-1 stencil-border font-mono text-xs uppercase tracking-[0.2em]">
                    <span>{meta.issueNumber}</span>
                    <span>•</span>
                    <span>{meta.issueDate}</span>
                    <span>•</span>
                    <span>MONO SEÇKİ</span>
                  </div>

                  <div className="relative">
                    <h1 className="font-display text-7xl sm:text-8xl md:text-9xl uppercase leading-[0.88] tracking-tight">
                      {meta.coverTitle}
                    </h1>
                    <p className="font-graffiti text-3xl sm:text-4xl -rotate-2 opacity-80 mt-2 sm:ml-2">
                      {meta.graffitiTagline}
                    </p>
                  </div>

                  <p className="font-serif text-xl sm:text-2xl leading-relaxed opacity-85 max-w-2xl">
                    {meta.manifesto}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <button
                      type="button"
                      onClick={handleStartCinema}
                      className="px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest border border-current hover:bg-white hover:text-black transition flex items-center gap-2.5"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span>BÖLÜMÜ İZLE</span>
                    </button>
                    <a
                      href="#galleryStart"
                      className="px-5 py-3 font-mono text-xs uppercase tracking-widest opacity-75 hover:opacity-100 transition"
                    >
                      KARELERİ İNCELE ↓
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="relative p-3 sm:p-4 stencil-border" style={{ backgroundColor: 'var(--card-bg)' }}>
                    <div className="tape-strip w-24 h-6 absolute -top-3 left-1/2 -translate-x-1/2 -rotate-2 z-10" />
                    <div className="aspect-[4/5] overflow-hidden bg-black relative">
                      <img
                        src={meta.coverImage}
                        alt="Kapak Fotoğrafı"
                        className="w-full h-full object-cover darkroom-photo"
                      />
                      <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end text-[10px] font-mono text-white bg-black/75 px-2.5 py-1.5 backdrop-blur-sm">
                        <span>{meta.coverCredit || `KAPAK KARESİ // ${meta.issueNumber}`}</span>
                        <span>35MM • TRI-X 400</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section
              id="galleryStart"
              className="py-6 border-b flex flex-wrap items-center justify-between gap-4 font-mono text-xs uppercase tracking-wider opacity-75"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <div className="flex items-center gap-6">
                <span>
                  BÖLÜMDEKİ FOTOĞRAF: <strong>{slides.length}</strong>
                </span>
                <span>
                  BÖLÜM: <strong>{chapter.title}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span>KONTAK BASKI KODU:</span>
                <span className="px-2 py-0.5 stencil-border">
                  {meta.contactCode || `#MN-${activeIssue.code}`}
                </span>
              </div>
            </section>

            <section className="pt-14 space-y-8">
              <div
                className="border-b pb-4 flex flex-col md:flex-row md:items-end justify-between gap-3"
                style={{ borderColor: 'var(--border-color)' }}
              >
                <div>
                  <span className="font-mono text-xs uppercase tracking-[0.25em] opacity-60">
                    BÖLÜM {chapter.code} // TÜM SEÇKİ
                  </span>
                  <h2 className="font-display text-4xl sm:text-6xl uppercase tracking-tight mt-1">
                    {chapter.title}
                  </h2>
                </div>
                <p className="font-serif italic text-lg sm:text-xl opacity-75 max-w-md">
                  {chapter.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
                {slides.length > 0 ? (
                  slides.map((photo, idx) => {
                    const rotationClass = idx % 2 === 0 ? '-rotate-[0.4deg]' : 'rotate-[0.4deg]';
                    return (
                      <article
                        key={photo.id}
                        className={`photo-card group relative p-3 sm:p-5 stencil-border transition-all duration-300 ${rotationClass}`}
                        style={{ backgroundColor: 'var(--card-bg)' }}
                      >
                        <div className="tape-strip w-20 h-5 absolute -top-2.5 left-6 -rotate-3 z-10" />
                        <div className="flex items-center justify-between font-mono text-[11px] opacity-60 mb-3">
                          <span>
                            KARE #{photo.chapterCode}-{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span>{photo.exif || '35MM'}</span>
                        </div>
                        <div
                          onClick={() => setLightboxPhoto(photo)}
                          className="aspect-[4/3] overflow-hidden bg-black cursor-pointer relative"
                        >
                          <img
                            src={photo.image}
                            alt={photo.title}
                            loading="lazy"
                            className="w-full h-full object-cover darkroom-photo"
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition flex items-end justify-end p-3">
                            <span className="opacity-0 group-hover:opacity-100 transition px-2.5 py-1 bg-black text-white font-mono text-[10px] uppercase tracking-wider">
                              BÜYÜT ↗
                            </span>
                          </div>
                        </div>
                        <div className="pt-4 space-y-2">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-2xl sm:text-3xl uppercase tracking-tight">
                              {photo.title}
                            </h3>
                            <span className="font-mono text-[11px] uppercase opacity-65 shrink-0">
                              {photo.author}
                            </span>
                          </div>
                          <p className="font-serif text-lg leading-snug opacity-85">{photo.story}</p>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <p className="font-mono text-xs opacity-50">
                    Bu bölümde henüz fotoğraf bulunmuyor. Editör stüdyosundan ekleyebilirsiniz.
                  </p>
                )}
              </div>
            </section>
          </div>
        )}

        <footer
          className="mt-28 pt-12 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <div className="font-display text-2xl tracking-wider uppercase">
              MONO FOTOĞRAFÇILIK KULÜBÜ
            </div>
            <p className="font-mono text-xs opacity-65 mt-1">
              Sokak, Belgesel ve Fotoğraf Seçkisi • Tüm Hakları Saklıdır.
            </p>
            <div className="font-mono text-xs opacity-80 mt-3 space-y-1">
              <div>
                Instagram:{' '}
                <a
                  href="https://instagram.com/monofotografk"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:opacity-100"
                >
                  @monofotografk
                </a>
              </div>
              <div>
                E-Posta:{' '}
                <a
                  href="mailto:monofotografcilikkulubu@gmail.com"
                  className="underline hover:opacity-100"
                >
                  monofotografcilikkulubu@gmail.com
                </a>
              </div>
            </div>
          </div>
          <div className="font-graffiti text-2xl opacity-75">
            Bizim için her fotoğraf, dünyayı algılayışımızın benzersiz bir monotipidir!
          </div>
        </footer>
      </main>

      <LightboxModal photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
      <CinemaModal
        isOpen={isCinemaOpen}
        slides={slides}
        musicUrl={meta.musicUrl}
        onClose={() => setIsCinemaOpen(false)}
      />
      <StudioModal
        isOpen={isStudioOpen}
        onClose={() => setIsStudioOpen(false)}
        state={state}
        activeIssue={activeIssue}
        onUpdateState={handleUpdateState}
        onSelectIssue={handleOpenIssue}
        onToggleWriteLock={handleToggleWriteLock}
        onExportHtml={handleExportHtml}
      />

      {isAuthOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 text-white flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="max-w-md w-full border border-white/25 bg-neutral-950 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <span className="font-mono text-xs uppercase tracking-widest text-amber-400">
                EDİTÖR ERİŞİM KİLİDİ
              </span>
              <button
                type="button"
                onClick={() => setIsAuthOpen(false)}
                className="text-xs font-mono text-white/60 hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="font-serif text-lg text-white/80">
              Bu alan yalnızca dergi editörüne açıktır. Devam etmek için Supabase e-posta ve parolanızla giriş yapın.
            </p>
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-white/60 mb-1.5">
                  EDİTÖR E-POSTASI
                </label>
                <input
                  type="email"
                  placeholder="ornek@gmail.com"
                  autoComplete="off"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full px-3 py-2.5 bg-black border border-white/25 font-mono text-sm text-white focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase tracking-wider text-white/60 mb-1.5">
                  EDİTÖR PAROLASI
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  required
                  value={authPass}
                  onChange={(e) => setAuthPass(e.target.value)}
                  className="w-full px-3 py-2.5 bg-black border border-white/25 font-mono text-sm text-white focus:outline-none focus:border-amber-400"
                />
                {authError && (
                  <p className="text-xs font-mono text-red-400 mt-1.5">{authError}</p>
                )}
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-amber-400 text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-amber-300 transition"
              >
                STÜDYOYU AÇ
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
