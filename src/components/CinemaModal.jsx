import React, { useEffect, useState } from 'react';
import { exhibitionAudio } from '../lib/audioEngine';

export default function CinemaModal({ isOpen, slides, musicUrl, onClose }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlayingSlide, setIsPlayingSlide] = useState(true);
  const [soundMode, setSoundMode] = useState('none');
  const [ytVideoId, setYtVideoId] = useState('');

  useEffect(() => {
    if (!isOpen) {
      exhibitionAudio.stopAll();
      setSoundMode('none');
      setYtVideoId('');
      document.body.classList.remove('modal-open');
      return;
    }

    document.body.classList.add('modal-open');
    setCurrentIndex(0);
    setIsPlayingSlide(true);

    exhibitionAudio.playTrack(musicUrl).then((res) => {
      setSoundMode(res.mode);
      if (res.mode === 'youtube' && res.ytId) {
        setYtVideoId(res.ytId);
      }
    });

    return () => {
      exhibitionAudio.stopAll();
      document.body.classList.remove('modal-open');
    };
  }, [isOpen, musicUrl]);

  useEffect(() => {
    if (!isOpen || !isPlayingSlide || slides.length === 0) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [isOpen, isPlayingSlide, slides.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setCurrentIndex((prev) => (prev + 1) % slides.length);
      if (e.key === 'ArrowLeft') setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, slides.length, onClose]);

  if (!isOpen || slides.length === 0) return null;

  const slide = slides[currentIndex] || slides[0];
  const progress = ((currentIndex + 1) / slides.length) * 100;

  const handleToggleSound = async () => {
    if (soundMode !== 'none') {
      exhibitionAudio.stopAll();
      setSoundMode('none');
      setYtVideoId('');
    } else {
      exhibitionAudio.unlockOnUserGesture();
      const res = await exhibitionAudio.playTrack(musicUrl);
      setSoundMode(res.mode);
      if (res.mode === 'youtube' && res.ytId) {
        setYtVideoId(res.ytId);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col select-none">
      <div className="flex items-center justify-between px-3 sm:px-8 py-3 sm:py-4 border-b border-white/15 bg-black/90 shrink-0 z-20">
        <div className="flex items-center gap-3">
          <span className="font-display text-lg sm:text-xl tracking-wider">MONO</span>
          <span className="text-[11px] font-mono text-white/60 uppercase truncate max-w-[130px] sm:max-w-none">
            BÖLÜM {slide.chapterCode} // {slide.chapterTitle}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={handleToggleSound}
            className="px-2.5 sm:px-3 py-1.5 text-xs font-mono uppercase border border-white/25 hover:border-white transition flex items-center gap-1.5"
          >
            <span>{soundMode !== 'none' ? '🔊' : '🔇'}</span>
            <span className="hidden sm:inline">
              {soundMode !== 'none' ? 'SERGİ MÜZİĞİ AÇIK' : 'SERGİ MÜZİĞİ KAPALI'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsPlayingSlide((p) => !p)}
            className="px-2.5 sm:px-3 py-1.5 text-xs font-mono uppercase bg-white text-black font-bold hover:bg-neutral-200 transition"
          >
            {isPlayingSlide ? 'DURAKLAT' : 'DEVAM ET'}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 sm:px-3 py-1.5 text-xs font-mono uppercase border border-white/25 hover:bg-white hover:text-black transition"
          >
            ✕ KAPAT
          </button>
        </div>
      </div>

      <div className="w-full h-1 bg-white/15 shrink-0">
        <div className="h-full bg-white transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>

      <div className="relative flex-1 overflow-y-auto overscroll-contain px-4 sm:px-16 py-5 sm:py-8">
        <div className="min-h-full flex items-start lg:items-center justify-center">
          <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-10 items-center pb-6">
            <div className="lg:col-span-8 flex flex-col items-center justify-center relative">
              <div className="relative max-h-[45dvh] sm:max-h-[68vh] overflow-hidden border border-white/20 bg-neutral-950 shadow-2xl">
                <img
                  key={slide.id}
                  src={slide.image}
                  alt={slide.title}
                  className="max-h-[45dvh] sm:max-h-[68vh] w-auto object-contain darkroom-photo animate-ken-burns"
                />
              </div>

              <div className="flex lg:hidden items-center justify-between w-full max-w-xs mt-3 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="px-4 py-2 border border-white/25 bg-neutral-900 active:bg-white active:text-black"
                >
                  ← ÖNCEKİ
                </button>
                <span className="text-white/60">
                  {String(currentIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentIndex((prev) => (prev + 1) % slides.length)}
                  className="px-4 py-2 border border-white/25 bg-neutral-900 active:bg-white active:text-black"
                >
                  SONRAKİ →
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 space-y-3 sm:space-y-4 text-left">
              <div className="hidden lg:block font-mono text-xs text-white/50 uppercase tracking-widest">
                {String(currentIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </div>
              <h2 className="font-display text-3xl sm:text-5xl uppercase leading-none tracking-tight">
                {slide.title}
              </h2>
              <p className="font-serif text-lg sm:text-xl text-white/85 leading-relaxed">
                {slide.story}
              </p>
              <div className="pt-3 border-t border-white/15 space-y-1 font-mono text-xs text-white/60">
                <div>
                  FOTOĞRAF: <span className="text-white">{slide.author}</span>
                </div>
                <div>
                  TEKNİK NOT: <span className="text-white/90">{slide.exif || '35MM'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length)}
          className="hidden lg:block fixed left-6 top-1/2 -translate-y-1/2 z-20 p-3 bg-black/70 border border-white/20 hover:bg-white hover:text-black transition font-mono text-sm"
        >
          ←
        </button>
        <button
          type="button"
          onClick={() => setCurrentIndex((prev) => (prev + 1) % slides.length)}
          className="hidden lg:block fixed right-6 top-1/2 -translate-y-1/2 z-20 p-3 bg-black/70 border border-white/20 hover:bg-white hover:text-black transition font-mono text-sm"
        >
          →
        </button>
      </div>

      {soundMode === 'youtube' && ytVideoId && (
        <div className="fixed bottom-16 right-3 z-30 w-56 sm:w-64 h-32 sm:h-36 border border-white/30 bg-neutral-950 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-2 py-1 bg-neutral-900 border-b border-white/15 font-mono text-[10px] text-white/80">
            <span>SERGİ MÜZİĞİ (DOKUN)</span>
            <button
              type="button"
              onClick={() => {
                setSoundMode('none');
                setYtVideoId('');
              }}
              className="text-white/70 hover:text-white px-1"
            >
              ✕
            </button>
          </div>
          <iframe
            className="w-full h-[calc(100%-24px)]"
            src={`https://www.youtube.com/embed/${encodeURIComponent(ytVideoId)}?autoplay=1&loop=1&playlist=${encodeURIComponent(ytVideoId)}&playsinline=1`}
            title="Sergi Müziği"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}

      <div className="px-3 py-2.5 border-t border-white/15 bg-black/95 flex items-center justify-start sm:justify-center gap-2 overflow-x-auto shrink-0">
        {slides.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setCurrentIndex(idx)}
            className={`w-12 h-9 sm:w-14 sm:h-10 overflow-hidden border-2 transition shrink-0 ${
              idx === currentIndex ? 'border-white opacity-100' : 'border-transparent opacity-45 hover:opacity-100'
            }`}
          >
            <img src={s.image} alt="" className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
