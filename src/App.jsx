import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { exhibitionAudio } from './lib/audioEngine';
import CinemaModal from './components/CinemaModal';
import StudioModal from './components/StudioModal';

const STORAGE_KEY = 'mono_zine_single_chapter_v14';
const WRITE_LOCK_KEY = 'mono_studio_write_enabled_v1';
const SUPABASE_URL = 'https://pthifgmpwhbkodttgcox.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_N543WgUyDwLkIkbnckOlaQ_tYUyuWUS';
const ALLOWED_ADMIN_UID = '289aff89-1dfe-48bf-89ca-507e3d39fae9';
const SUPABASE_ROW_ID = 'main';

export const DEFAULT_DATA = {
  editorPassword: '',
  studioWriteEnabled: false,
  activeIssueId: 'issue-01',
  issues: [
    {
      id: 'issue-01',
      code: '01',
      meta: {
        issueNumber: 'SAYI 01',
        issueDate: 'ARALIK 2026',
        contactCode: '#MN-2026-01',
        coverTitle: 'ESNAF',
        graffitiTagline: '"Kepenk açılır, şehrin nabzı atmaya başlar..."',
        manifesto:
          "Sabahın ilk ışığıyla birlikte çay ocağından yükselen buhar, demir kepenklerin metalik sesi ve yılların izini taşıyan nasırlı eller... MONO Fotoğrafçılık Kulübü'nün ilk sayısında sokağın hafızasını tutan zanaatkârların ve mahalle esnafının izini sürüyoruz.",
        coverImage:
          'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?auto=format&fit=crop&w=1000&q=85',
        coverCredit: '',
        musicUrl: '',
        musicName: '',
      },
      chapter: {
        id: 'ch-01-esnaf',
        code: '01',
        title: 'ESNAF',
        subtitle: 'Sokağın hafızasını tutan zanaatkârlar, sabah kepenkleri ve mahalle emeği...',
        photos: [
          {
            id: 'p-01-101',
            title: 'İlk Çay ve Gazete',
            author: 'MONO Arşiv',
            exif: '35mm • f/2.0 • 1/250s • ISO 400',
            story:
              'Saat henüz 06:30. Pasajın demir kapısı aralanırken içeriden sızan ilk sıcak ışık ve taze demlenmiş çayın kokusu sokağa karışıyor.',
            image:
              'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1000&q=85',
          },
          {
            id: 'p-01-102',
            title: 'Vitrin Camında Yansıma',
            author: 'MONO Arşiv',
            exif: '50mm • f/2.8 • 1/500s • ISO 200',
            story:
              'Yıllardır aynı köşede duran dükkânın camında hem geçmişin izleri hem de karşı kaldırımdan geçen sabah telaşı üst üste biniyor.',
            image:
              'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1000&q=85',
          },
          {
            id: 'p-01-201',
            title: 'Çekiç ve Örs Ritmi',
            author: 'MONO Arşiv',
            exif: '85mm • f/1.8 • 1/400s • ISO 800',
            story:
              'Kırk yıllık ustanın elleri hiç tereddüt etmeden şekil veriyor. Atölyedeki tek ışık kaynağı yüksekteki küçük pencereden düşen sert gün ışığı.',
            image:
              'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?auto=format&fit=crop&w=1000&q=85',
          },
          {
            id: 'p-01-202',
            title: 'Terzinin Makası',
            author: 'MONO Arşiv',
            exif: '35mm • f/2.4 • 1/160s • ISO 640',
            story:
              'Kumaşın üzerindeki tebeşir çizgileri, bir ömürlük ölçünün ve sabrın sessiz haritası gibi duruyor.',
            image:
              'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=1000&q=85',
          },
          {
            id: 'p-01-301',
            title: 'İki Tabure Arası',
            author: 'MONO Arşiv',
            exif: '28mm • f/4.0 • 1/320s • ISO 400',
            story:
              'Öğle yoğunluğu geçtikten sonra kapı önüne atılan iki alçak tabure, mahallenin bütün haberlerinin toplandığı yerdir.',
            image:
              'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1000&q=85',
          },
          {
            id: 'p-01-302',
            title: 'Akşam Üstü Gölgesi',
            author: 'MONO Arşiv',
            exif: '50mm • f/2.0 • 1/640s • ISO 100',
            story:
              'Güneş dar sokağın ucundan çekilirken uzayan gölgeler, günün yorgunluğunu ve bereketini beraberinde taşıyor.',
            image:
              'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1000&q=85',
          },
        ],
      },
    },
  ],
};

function normalizeIssue(rawIssue) {
  const iss = { ...(rawIssue || {}) };
  if (!iss.chapter && Array.isArray(iss.chapters)) {
    const mergedPhotos = iss.chapters.flatMap((c) => c.photos || []);
    iss.chapter = {
      id: `ch-${iss.code || '01'}-main`,
      code: iss.code || '01',
      title: (iss.meta && iss.meta.coverTitle) || 'ESNAF',
      subtitle: (iss.chapters[0] && iss.chapters[0].subtitle) || 'Seçki bölümü',
      photos: mergedPhotos,
    };
    delete iss.chapters;
  }
  if (!iss.chapter) {
    iss.chapter = {
      id: `ch-${iss.code || '01'}-main`,
      code: iss.code || '01',
      title: (iss.meta && iss.meta.coverTitle) || 'ESNAF',
      subtitle: 'Seçki bölümü',
      photos: [],
    };
  }
  if (!Array.isArray(iss.chapter.photos)) {
    iss.chapter.photos = [];
  }
  iss.meta = {
    ...(iss.meta || {}),
    coverCredit: '',
    musicUrl: typeof iss.meta?.musicUrl === 'string' ? iss.meta.musicUrl : '',
    musicName: typeof iss.meta?.musicName === 'string' ? iss.meta.musicName : '',
  };
  return iss;
}

function normalizeState(rawState) {
  const base = JSON.parse(JSON.stringify(DEFAULT_DATA));
  if (!rawState || !Array.isArray(rawState.issues) || rawState.issues.length === 0) {
    return base;
  }
  const issues = rawState.issues.map(normalizeIssue);
  const activeExists = issues.some((i) => i.id === rawState.activeIssueId);
  return {
    ...base,
    ...rawState,
    editorPassword: typeof rawState.editorPassword === 'string' ? rawState.editorPassword : '',
    studioWriteEnabled: Boolean(rawState.studioWriteEnabled),
    issues,
    activeIssueId: activeExists ? rawState.activeIssueId : issues[0].id,
  };
}

function loadInitialState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && Array.isArray(parsed.issues) && parsed.issues.length > 0) {
        return normalizeState(parsed);
      }
    }
  } catch (_) {}
  return normalizeState(DEFAULT_DATA);
}

function getSortedIssues(issues) {
  return [...(issues || [])].sort((a, b) => {
    const numA = parseInt(a.code || (a.meta && a.meta.issueNumber || '').replace(/\D+/g, ''), 10);
    const numB = parseInt(b.code || (b.meta && a.meta.issueNumber || '').replace(/\D+/g, ''), 10);
    if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    return 0;
  });
}

function parseInstagramProfile(rawAuthor) {
  if (!rawAuthor || typeof rawAuthor !== 'string') return null;
  const trimmed = rawAuthor.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const cleanHandle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
  if (!cleanHandle) return null;
  return {
    handle: `@${cleanHandle}`,
    url: `https://www.instagram.com/${encodeURIComponent(cleanHandle)}/`,
  };
}

function renderAuthorLink(rawAuthor, extraClass = '') {
  const ig = parseInstagramProfile(rawAuthor);
  if (!ig) {
    return (
      <span className={`font-mono text-[11px] uppercase opacity-65 shrink-0 ${extraClass}`}>
        {rawAuthor}
      </span>
    );
  }
  return (
    <a
      href={ig.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`font-mono text-[11px] uppercase underline opacity-85 hover:opacity-100 shrink-0 ${extraClass}`}
      title={`${ig.handle} Instagram profilini aç`}
    >
      {ig.handle} ↗
    </a>
  );
}

export default function App() {
  const [state, setState] = useState(() => loadInitialState());
  const [currentView, setCurrentView] = useState('home');
  const [isPaperMode, setIsPaperMode] = useState(false);

  const [cinemaOpen, setCinemaOpen] = useState(false);
  const [cinemaStartIndex, setCinemaStartIndex] = useState(0);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [studioOpen, setStudioOpen] = useState(false);
  const [isEditorUnlocked, setIsEditorUnlocked] = useState(false);

  const authTokenRef = useRef(null);
  const authUserIdRef = useRef(null);
  const logoClickCountRef = useRef(0);
  const logoClickTimerRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isPaperMode) {
      root.classList.add('paper-mode');
      root.classList.remove('dark');
    } else {
      root.classList.remove('paper-mode');
      root.classList.add('dark');
    }
  }, [isPaperMode]);

  const getHeaders = useCallback((extra = {}) => {
    const key = (window.MONO_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY || '').trim();
    const headers = {
      apikey: key,
      ...extra,
    };
    if (authTokenRef.current) {
      headers.Authorization = `Bearer ${authTokenRef.current}`;
    } else if (!key.startsWith('sb_publishable_')) {
      headers.Authorization = `Bearer ${key}`;
    }
    return headers;
  }, []);

  const fetchRemoteArchive = useCallback(async () => {
    const url = `${SUPABASE_URL}/rest/v1/mono_archive?id=eq.${encodeURIComponent(SUPABASE_ROW_ID)}&select=data`;
    const res = await fetch(url, { headers: getHeaders() });
    if (!res.ok) {
      throw new Error(`Supabase okuma hatası (${res.status})`);
    }
    const rows = await res.json();
    if (Array.isArray(rows) && rows[0] && rows[0].data && typeof rows[0].data === 'object') {
      return normalizeState(rows[0].data);
    }
    return null;
  }, [getHeaders]);

  const pushRemoteArchive = useCallback(
    async (targetState) => {
      if (!authTokenRef.current || authUserIdRef.current !== ALLOWED_ADMIN_UID) {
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
          data: targetState,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        throw new Error(`Supabase yazma hatası (${res.status})`);
      }
    },
    [getHeaders]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const remote = await fetchRemoteArchive();
        if (active && remote && Array.isArray(remote.issues) && remote.issues.length > 0) {
          setState(remote);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(remote));
          } catch (_) {}
        }
      } catch (_) {}
    })();
    return () => {
      active = false;
    };
  }, [fetchRemoteArchive]);

  const persistState = useCallback(
    async (nextState, { notifyOnError = false } = {}) => {
      const normalized = normalizeState(nextState);
      setState(normalized);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch (_) {
        alert('Tarayıcı yerel depolama alanı (localStorage) doldu! Güncel yedeğinizi dışa aktarmanız önerilir.');
      }
      try {
        await pushRemoteArchive(normalized);
        return true;
      } catch (_) {
        if (notifyOnError) {
          alert('Supabase kaydı yapılamadı. Yetkili editör oturumunun açık olduğundan emin olun.');
        }
        return false;
      }
    },
    [pushRemoteArchive]
  );

  const sortedIssues = useMemo(() => getSortedIssues(state.issues), [state.issues]);

  const activeIssue = useMemo(() => {
    const found = (state.issues || []).find((i) => i.id === state.activeIssueId);
    return normalizeIssue(found || sortedIssues[0] || DEFAULT_DATA.issues[0]);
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

  const cinemaSlides = useMemo(
    () =>
      photos.map((p) => ({
        ...p,
        chapterCode: chapter.code || activeIssue.code || '01',
        chapterTitle: chapter.title || meta.coverTitle || 'ESNAF',
      })),
    [photos, chapter.code, chapter.title, activeIssue.code, meta.coverTitle]
  );

  useEffect(() => {
    if (currentView === 'home') {
      document.title = 'MONO — Dijital Fotoğraf Dergisi | Sayı Arşivi';
    } else {
      document.title = `MONO — ${meta.issueNumber || 'SAYI 01'}: ${meta.coverTitle || 'ESNAF'} | Dijital Fotoğraf Dergisi`;
    }
  }, [currentView, meta.issueNumber, meta.coverTitle]);

  const openIssueView = (issueId) => {
    const next = normalizeState({
      ...state,
      activeIssueId: issueId,
    });
    persistState(next);
    setCurrentView('issue');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openHomeView = () => {
    setCurrentView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCinema = async (startIdx = 0) => {
    if (!cinemaSlides.length) {
      alert('Bu bölümde henüz izlenecek fotoğraf bulunmuyor.');
      return;
    }
    exhibitionAudio.unlockOnUserGesture();
    setCinemaStartIndex(startIdx);
    setCinemaOpen(true);
    await exhibitionAudio.playTrack(meta.musicUrl || '');
  };

  const handleCloseCinema = () => {
    exhibitionAudio.stopAll();
    setCinemaOpen(false);
  };

  const triggerEditorAuth = useCallback(() => {
    if (isEditorUnlocked && authTokenRef.current) {
      setStudioOpen(true);
      return;
    }
    setAuthError('');
    setAuthEmail('');
    setAuthPassword('');
    setAuthModalOpen(true);
  }, [isEditorUnlocked]);

  const handleLogoClick = () => {
    logoClickCountRef.current += 1;
    if (logoClickTimerRef.current) clearTimeout(logoClickTimerRef.current);
    logoClickTimerRef.current = setTimeout(() => {
      logoClickCountRef.current = 0;
    }, 1800);

    if (logoClickCountRef.current >= 5) {
      logoClickCountRef.current = 0;
      triggerEditorAuth();
    } else if (logoClickCountRef.current === 1 && currentView !== 'home') {
      openHomeView();
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        triggerEditorAuth();
      }
      if (e.key === 'Escape' && lightboxPhoto) {
        setLightboxPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerEditorAuth, lightboxPhoto]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('edit') === '1') {
      const t = setTimeout(triggerEditorAuth, 300);
      return () => clearTimeout(t);
    }
  }, [triggerEditorAuth]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const key = (window.MONO_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY || '').trim();
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          apikey: key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: authEmail.trim(),
          password: authPassword,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.access_token) {
        throw new Error('Hatalı e-posta veya parola.');
      }
      const user = payload.user;
      if (!user || user.id !== ALLOWED_ADMIN_UID) {
        throw new Error('Bu hesap yetkili editör UID değerine sahip değil.');
      }

      authTokenRef.current = payload.access_token;
      authUserIdRef.current = user.id;
      setIsEditorUnlocked(true);
      setAuthModalOpen(false);
      setAuthPassword('');

      try {
        const remote = await fetchRemoteArchive();
        if (remote && Array.isArray(remote.issues) && remote.issues.length > 0) {
          setState(remote);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(remote));
        } else {
          await pushRemoteArchive(state);
        }
      } catch (_) {}

      setStudioOpen(true);
    } catch (err) {
      authTokenRef.current = null;
      authUserIdRef.current = null;
      setAuthError(err?.message || 'Hatalı e-posta veya parola. Tekrar deneyin.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleToggleWriteLock = async (nextVal) => {
    const prev = Boolean(state.studioWriteEnabled);
    const updated = normalizeState({ ...state, studioWriteEnabled: Boolean(nextVal) });
    setState(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      localStorage.setItem(WRITE_LOCK_KEY, String(Boolean(nextVal)));
    } catch (_) {}
    try {
      await pushRemoteArchive(updated);
      return true;
    } catch (_) {
      const reverted = normalizeState({ ...state, studioWriteEnabled: prev });
      setState(reverted);
      alert('Supabase yazma kilidi güncellenemedi. Oturumunuzu ve SQL politikasını kontrol edin.');
      return false;
    }
  };

  const handleExportHtml = (currentState) => {
    const safeState = normalizeState(currentState || state);
    const serialized = JSON.stringify(safeState, null, 2).replace(/<\//g, '<\\/');
    const htmlContent = `<!DOCTYPE html>
<html lang="tr" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MONO — Dijital Fotoğraf Dergisi</title>
</head>
<body class="bg-black text-white">
  <div id="root"></div>
  <script id="mono-embedded-data" type="application/json">
${serialized}
  </script>
  <script type="module" src="./src/main.jsx"></script>
</body>
</html>`;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const lightboxIg = lightboxPhoto ? parseInstagramProfile(lightboxPhoto.author) : null;

  return (
    <div className="min-h-screen font-sans antialiased selection:bg-white selection:text-black">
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
              type="button"
              onClick={handleLogoClick}
              title="MONO Fotoğrafçılık Kulübü"
              className="group flex items-center focus:outline-none select-none"
              aria-label="MONO Logo"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 -38 508 234"
                className="h-9 sm:h-10 w-auto transition-transform duration-300 group-hover:scale-[1.02]"
              >
                <path
                  d="M 0 0 H 30 V 40 H 50 V 80 H 70 V 40 H 90 V 0 H 120 V 160 H 90 V 90 H 70 V 130 H 50 V 90 H 30 V 160 H 0 Z"
                  fill="currentColor"
                />

                <g transform="translate(140, 0)">
                  <path d="M 0 0 H 100 V 160 H 0 Z M 25 25 H 75 V 135 H 25 Z" fill="currentColor" />
                  <rect x="42" y="45" width="20" height="65" fill="var(--bg-color)" />
                  <rect x="28" y="45" width="20" height="20" fill="var(--bg-color)" />
                </g>

                <g transform="translate(260, 0)">
                  <rect x="0" y="0" width="30" height="160" fill="currentColor" />
                  <rect x="90" y="0" width="30" height="160" fill="currentColor" />
                  <rect x="30" y="30" width="25" height="40" fill="currentColor" />
                  <rect x="50" y="65" width="25" height="40" fill="currentColor" />
                  <rect x="70" y="100" width="25" height="40" fill="currentColor" />
                </g>

                <g transform="translate(400, 0)">
                  <g fill="currentColor">
                    <rect x="20" y="-8" width="60" height="8" />
                    <rect x="32" y="-22" width="36" height="14" />
                    <rect x="38" y="-22" width="6" height="14" fill="var(--bg-color)" />
                    <rect x="50" y="-22" width="6" height="14" fill="var(--bg-color)" />
                    <rect x="62" y="-22" width="6" height="14" fill="var(--bg-color)" />

                    <rect x="24" y="-34" width="52" height="12" />
                    <rect x="36" y="-34" width="28" height="4" fill="var(--bg-color)" />
                    <rect x="46" y="-34" width="8" height="12" fill="var(--bg-color)" />
                  </g>

                  <path d="M 0 0 H 100 V 160 H 0 Z M 25 25 H 75 V 135 H 25 Z" fill="currentColor" />
                  <rect x="42" y="45" width="20" height="65" fill="var(--bg-color)" />
                  <rect x="28" y="45" width="20" height="20" fill="var(--bg-color)" />
                </g>

                <rect x="0" y="190" width="500" height="4" fill="currentColor" fillOpacity="0.3" />
                <rect x="0" y="190" width="140" height="4" fill="currentColor" />
              </svg>
            </button>
            <div
              className="hidden md:flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest opacity-60 border-l pl-4"
              style={{ borderColor: 'var(--border-color)' }}
            >
              <span>DİJİTAL FOTOĞRAF DERGİSİ</span>
              <span>//</span>
              <span>{currentView === 'home' ? 'SAYI ARŞİVİ' : `${meta.issueNumber}: ${meta.coverTitle}`}</span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2 font-mono text-xs uppercase tracking-widest opacity-75">
            <span>{currentView === 'home' ? 'ARŞİV //' : 'BÖLÜM //'}</span>
            <strong>{currentView === 'home' ? `${sortedIssues.length} SAYI` : chapter.title}</strong>
          </div>

          <div className="flex items-center gap-2">
            {currentView !== 'home' && (
              <button
                type="button"
                onClick={openHomeView}
                className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider stencil-border hover:opacity-80 transition flex items-center gap-1.5"
                title="Ana Sayfa / Sayı Arşivi"
              >
                <span>← ANA SAYFA</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsPaperMode((p) => !p)}
              className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider stencil-border hover:opacity-80 transition flex items-center gap-1.5"
              title="Karanlık Oda / Baskı Kağıdı Görünümü"
            >
              <span className="w-2 h-2 rounded-full bg-current inline-block" />
              <span className="hidden sm:inline">{isPaperMode ? 'KARANLIK ODA' : 'BASKI KAĞIDI'}</span>
            </button>

            {currentView !== 'home' && (
              <button
                type="button"
                onClick={() => handleOpenCinema(0)}
                className="px-4 py-1.5 text-xs font-mono font-bold uppercase tracking-widest bg-white text-black hover:invert transition flex items-center gap-2 border border-current"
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
                onClick={() => setStudioOpen(true)}
                className="px-3 py-1.5 text-xs font-mono font-bold uppercase tracking-wider bg-amber-400 text-black hover:bg-amber-300 transition flex items-center gap-1.5"
              >
                <span>+ STÜDYO</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-24">
        {currentView === 'home' ? (
          <div className="space-y-14">
            <section className="pt-10 sm:pt-16 pb-12 border-b" style={{ borderColor: 'var(--border-color)' }}>
              <div className="max-w-4xl space-y-6">
                <div className="inline-flex items-center gap-3 px-3 py-1 stencil-border font-mono text-xs uppercase tracking-[0.2em]">
                  <span>MONO FOTOĞRAFÇILIK KULÜBÜ</span>
                  <span>•</span>
                  <span>DİJİTAL YAYIN ARŞİVİ</span>
                </div>

                <h1 className="font-display text-6xl sm:text-8xl md:text-9xl uppercase leading-[0.88] tracking-tight">
                  MONO&apos;NUN HAFIZASI
                </h1>

                <p className="font-graffiti text-3xl sm:text-4xl -rotate-1 opacity-85">
                  &quot;Bizim için her fotoğraf, dünyayı algılayışımızın benzersiz bir monotipidir!&quot;
                </p>

                <p className="font-serif text-xl sm:text-2xl leading-relaxed opacity-85 max-w-2xl">
                  MONO Fotoğrafçılık Kulübü&apos;nün tematik dijital fotoğraf seçkilerine hoş geldiniz. Aşağıdaki arşivden incelemek istediğiniz sayıyı seçerek sergiye ve hikâyelere adım atabilirsiniz.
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
                {sortedIssues.map((rawIss, idx) => {
                  const iss = normalizeIssue(rawIss);
                  const issMeta = iss.meta;
                  const photoCount = iss.chapter?.photos?.length || 0;
                  const rotationClass = idx % 2 === 0 ? '-rotate-[0.35deg]' : 'rotate-[0.35deg]';

                  return (
                    <article
                      key={iss.id || idx}
                      onClick={() => openIssueView(iss.id)}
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
                          <span className="opacity-65">{issMeta.contactCode || `#MN-${iss.code}`}</span>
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
                  onClick={openHomeView}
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
                        onClick={() => openIssueView(iss.id)}
                        className={`px-3 py-1 font-mono text-xs uppercase tracking-wider transition border ${
                          isCurrent
                            ? 'bg-white text-black border-white font-bold'
                            : 'stencil-border opacity-70 hover:opacity-100'
                        }`}
                      >
                        {iss.meta?.issueNumber} // {iss.meta?.coverTitle}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="font-mono text-[11px] uppercase tracking-wider opacity-60">
                ARŞİV TOPLAMI: <strong>{sortedIssues.length}</strong> SAYI
              </div>
            </section>

            <section
              id="coverSection"
              className="pt-10 sm:pt-14 pb-16 border-b"
              style={{ borderColor: 'var(--border-color)' }}
            >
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
                      onClick={() => handleOpenCinema(0)}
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
                  <div
                    className="relative p-3 sm:p-4 stencil-border"
                    style={{ backgroundColor: 'var(--card-bg)' }}
                  >
                    <div className="tape-strip w-24 h-6 absolute -top-3 left-1/2 -translate-x-1/2 -rotate-2 z-10" />
                    <div className="aspect-[4/5] overflow-hidden bg-black relative">
                      <img
                        src={meta.coverImage}
                        alt="Kapak Fotoğrafı"
                        className="w-full h-full object-cover darkroom-photo"
                      />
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
                  BÖLÜMDEKİ FOTOĞRAF: <strong>{photos.length}</strong>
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

            <div className="pt-14">
              <section className="space-y-8">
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

                {photos.length === 0 ? (
                  <p className="font-mono text-xs opacity-50">
                    Bu bölümde henüz fotoğraf bulunmuyor. Editör stüdyosundan ekleyebilirsiniz.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
                    {photos.map((photo, idx) => {
                      const rotationClass = idx % 2 === 0 ? '-rotate-[0.4deg]' : 'rotate-[0.4deg]';
                      return (
                        <article
                          key={photo.id || idx}
                          className={`photo-card group relative p-3 sm:p-5 stencil-border transition-all duration-300 ${rotationClass}`}
                          style={{ backgroundColor: 'var(--card-bg)' }}
                        >
                          <div className="tape-strip w-20 h-5 absolute -top-2.5 left-6 -rotate-3 z-10" />
                          <div className="flex items-center justify-between font-mono text-[11px] opacity-60 mb-3">
                            <span>
                              KARE #{chapter.code}-{String(idx + 1).padStart(2, '0')}
                            </span>
                            <span>{photo.exif || '35MM'}</span>
                          </div>
                          <div
                            onClick={() =>
                              setLightboxPhoto({
                                ...photo,
                                chapterCode: chapter.code,
                                chapterTitle: chapter.title,
                              })
                            }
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
                              {renderAuthorLink(photo.author)}
                            </div>
                            <p className="font-serif text-lg leading-snug opacity-85">{photo.story}</p>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        <footer
          className="mt-28 pt-12 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
          style={{ borderColor: 'var(--border-color)' }}
        >
          <div>
            <div className="font-display text-2xl tracking-wider uppercase">MONO FOTOĞRAFÇILIK KULÜBÜ</div>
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

      <CinemaModal
        isOpen={cinemaOpen}
        slides={cinemaSlides}
        startIndex={cinemaStartIndex}
        musicUrl={meta.musicUrl || ''}
        onClose={handleCloseCinema}
      />

      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-black/95 text-white flex items-center justify-center p-4 sm:p-8 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full border border-white/20 bg-neutral-950 p-4 sm:p-6 relative"
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute top-4 right-4 px-3 py-1 text-xs font-mono uppercase border border-white/30 hover:bg-white hover:text-black transition z-10"
            >
              ✕ KAPAT
            </button>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-8 bg-black flex items-center justify-center overflow-hidden">
                <img
                  src={lightboxPhoto.image}
                  alt={lightboxPhoto.title}
                  className="max-h-[75vh] w-auto object-contain darkroom-photo"
                />
              </div>
              <div className="md:col-span-4 space-y-4">
                <span className="font-mono text-[11px] uppercase tracking-widest text-white/50 block">
                  BÖLÜM {lightboxPhoto.chapterCode} // {lightboxPhoto.chapterTitle}
                </span>
                <h3 className="font-display text-3xl uppercase">{lightboxPhoto.title}</h3>
                <p className="font-serif text-lg text-white/85 leading-relaxed">{lightboxPhoto.story}</p>
                <div className="pt-4 border-t border-white/15 font-mono text-xs space-y-1.5 text-white/70">
                  <div>
                    <strong className="text-white">FOTOĞRAFÇI:</strong>{' '}
                    {lightboxIg ? (
                      <a
                        href={lightboxIg.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline text-white hover:opacity-80"
                      >
                        {lightboxIg.handle} ↗
                      </a>
                    ) : (
                      lightboxPhoto.author
                    )}
                  </div>
                  <div>
                    <strong className="text-white">ÇEKİM NOTU:</strong> {lightboxPhoto.exif || '-'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {authModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 text-white flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="max-w-md w-full border border-white/25 bg-neutral-950 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <span className="font-mono text-xs uppercase tracking-widest text-amber-400">
                EDİTÖR ERİŞİM KİLİDİ
              </span>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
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
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full px-3 py-2.5 bg-black border border-white/25 font-mono text-sm text-white focus:outline-none focus:border-amber-400"
                  required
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
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full px-3 py-2.5 bg-black border border-white/25 font-mono text-sm text-white focus:outline-none focus:border-amber-400"
                  required
                />
                {authError && <p className="text-xs font-mono text-red-400 mt-1.5">{authError}</p>}
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 bg-amber-400 text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-amber-300 disabled:opacity-50 transition"
              >
                {authLoading ? 'GİRİŞ YAPILIYOR...' : 'STÜDYOYU AÇ'}
              </button>
            </form>
          </div>
        </div>
      )}

      <StudioModal
        isOpen={studioOpen}
        onClose={() => setStudioOpen(false)}
        state={state}
        activeIssue={activeIssue}
        onUpdateState={(next) => persistState(next, { notifyOnError: true })}
        onSelectIssue={(id) => {
          openIssueView(id);
        }}
        onToggleWriteLock={handleToggleWriteLock}
        onExportHtml={handleExportHtml}
      />
    </div>
  );
}
