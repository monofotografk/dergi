import React, { useEffect } from 'react';

export default function LightboxModal({ photo, onClose }) {
  useEffect(() => {
    if (!photo) return;
    document.body.classList.add('modal-open');
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', handleKey);
    };
  }, [photo, onClose]);

  if (!photo) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 text-white overflow-y-auto overscroll-contain p-3 sm:p-8 backdrop-blur-md"
      onClick={onClose}
    >
      <div className="min-h-full flex items-start sm:items-center justify-center py-4">
        <div
          className="max-w-5xl w-full border border-white/20 bg-neutral-950 p-4 sm:p-6 relative"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex justify-end mb-3 sm:mb-0">
            <button
              type="button"
              onClick={onClose}
              className="sm:absolute sm:top-4 sm:right-4 px-3 py-1.5 text-xs font-mono uppercase border border-white/30 bg-black hover:bg-white hover:text-black transition z-10"
            >
              ✕ KAPAT
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-6 items-start md:items-center">
            <div className="md:col-span-8 bg-black flex items-center justify-center overflow-hidden">
              <img
                src={photo.image}
                alt={photo.title}
                className="max-h-[55dvh] sm:max-h-[75vh] w-auto object-contain darkroom-photo"
              />
            </div>

            <div className="md:col-span-4 space-y-4 pb-2">
              <span className="font-mono text-[11px] uppercase tracking-widest text-white/50 block">
                BÖLÜM {photo.chapterCode} // {photo.chapterTitle}
              </span>
              <h3 className="font-display text-3xl uppercase leading-tight">{photo.title}</h3>
              <p className="font-serif text-lg text-white/85 leading-relaxed">{photo.story}</p>
              <div className="pt-4 border-t border-white/15 font-mono text-xs space-y-1.5 text-white/70">
                <div>
                  <strong className="text-white">FOTOĞRAFÇI:</strong> {photo.author}
                </div>
                <div>
                  <strong className="text-white">ÇEKİM NOTU:</strong> {photo.exif || '-'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
