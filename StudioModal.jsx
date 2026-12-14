import React, { useState } from 'react';

function compressImage(file, maxWidth = 1200, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function StudioModal({
  isOpen,
  onClose,
  state,
  activeIssue,
  onUpdateState,
  onSelectIssue,
}) {
  const [tab, setTab] = useState('photos');
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoAuthor, setPhotoAuthor] = useState('');
  const [photoExif, setPhotoExif] = useState('');
  const [photoStory, setPhotoStory] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFile, setPhotoFile] = useState(null);

  const [newIssueTitle, setNewIssueTitle] = useState('');
  const [newIssueDate, setNewIssueDate] = useState('');
  const [newIssueTag, setNewIssueTag] = useState('');
  const [newIssueManifesto, setNewIssueManifesto] = useState('');

  const [musicUrlInput, setMusicUrlInput] = useState(activeIssue?.meta?.musicUrl || '');

  if (!isOpen || !activeIssue) return null;

  const handleAddPhoto = async (e) => {
    e.preventDefault();
    let imageSrc = photoUrl.trim();
    if (photoFile) {
      imageSrc = await compressImage(photoFile);
    }
    if (!imageSrc) {
      alert('Lütfen bir fotoğraf dosyası seçin veya görsel bağlantısı girin.');
      return;
    }

    const updatedIssues = state.issues.map((iss) => {
      if (iss.id !== activeIssue.id) return iss;
      return {
        ...iss,
        chapter: {
          ...iss.chapter,
          photos: [
            ...iss.chapter.photos,
            {
              id: `p-${Date.now()}`,
              title: photoTitle.trim(),
              author: photoAuthor.trim(),
              exif: photoExif.trim(),
              story: photoStory.trim(),
              image: imageSrc,
            },
          ],
        },
      };
    });

    await onUpdateState({ ...state, issues: updatedIssues });
    setPhotoTitle('');
    setPhotoAuthor('');
    setPhotoExif('');
    setPhotoStory('');
    setPhotoUrl('');
    setPhotoFile(null);
    alert('Fotoğraf seçkiye eklendi!');
  };

  const handleDeletePhoto = async (photoId) => {
    const updatedIssues = state.issues.map((iss) => {
      if (iss.id !== activeIssue.id) return iss;
      return {
        ...iss,
        chapter: {
          ...iss.chapter,
          photos: iss.chapter.photos.filter((p) => p.id !== photoId),
        },
      };
    });
    await onUpdateState({ ...state, issues: updatedIssues });
  };

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    const nextNum = state.issues.length + 1;
    const padded = String(nextNum).padStart(2, '0');
    const titleUpper = newIssueTitle.trim().toUpperCase();
    const newId = `issue-${padded}-${Date.now()}`;

    const newIssue = {
      id: newId,
      code: padded,
      meta: {
        issueNumber: `SAYI ${padded}`,
        issueDate: newIssueDate.trim().toUpperCase() || '2027',
        contactCode: `#MN-2027-${padded}`,
        coverTitle: titleUpper,
        graffitiTagline: newIssueTag.trim() || '"Yeni kadraj, yeni sokak..."',
        manifesto: newIssueManifesto.trim() || 'MONO Fotoğrafçılık Kulübü arşivinin yeni sayısı.',
        coverImage: activeIssue.meta.coverImage,
        coverCredit: `KAPAK KARESİ // SAYI ${padded}`,
        musicUrl: '',
        musicName: '',
      },
      chapter: {
        id: `ch-${padded}-${Date.now()}`,
        code: padded,
        title: titleUpper,
        subtitle: `${titleUpper} seçkisine ait tüm fotoğraflar`,
        photos: [],
      },
    };

    await onUpdateState({
      ...state,
      activeIssueId: newId,
      issues: [...state.issues, newIssue],
    });
    onSelectIssue(newId);
    setNewIssueTitle('');
    setNewIssueDate('');
    setNewIssueTag('');
    setNewIssueManifesto('');
    alert(`SAYI ${padded} oluşturuldu!`);
  };

  const handleSaveMusic = async () => {
    const updatedIssues = state.issues.map((iss) => {
      if (iss.id !== activeIssue.id) return iss;
      return {
        ...iss,
        meta: {
          ...iss.meta,
          musicUrl: musicUrlInput.trim(),
          musicName: musicUrlInput.trim(),
        },
      };
    });
    await onUpdateState({ ...state, issues: updatedIssues });
    alert('Sergi müziği kaydedildi!');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 text-white flex items-center justify-center p-2 sm:p-6 backdrop-blur-md">
      <div className="max-w-4xl w-full max-h-[92dvh] flex flex-col border border-white/25 bg-neutral-950 shadow-2xl">
        <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between bg-neutral-900">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-amber-400 text-black font-mono text-[11px] font-bold">
              EDİTÖR STÜDYOSU
            </span>
            <span className="font-mono text-xs text-amber-300">
              {activeIssue.meta.issueNumber}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 border border-white/25 font-mono text-xs hover:bg-white hover:text-black"
          >
            ✕ KAPAT
          </button>
        </div>

        <div className="flex flex-wrap border-b border-white/15 font-mono text-xs uppercase bg-black">
          {[
            ['photos', '1. FOTOĞRAF EKLE'],
            ['manage', '2. MEVCUT KARELER'],
            ['issues', '3. SAYILAR (+)'],
            ['music', '4. SERGİ MÜZİĞİ'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-4 py-3 border-b-2 ${
                tab === key
                  ? 'border-amber-400 text-amber-400 font-bold'
                  : 'border-transparent text-white/60 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {tab === 'photos' && (
            <form onSubmit={handleAddPhoto} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <div>
                  <label className="block font-mono text-xs text-white/70 mb-1">FOTOĞRAF DOSYASI</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-xs text-white/70 mb-1">VEYA GÖRSEL URL</label>
                  <input
                    type="url"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-xs text-white/70 mb-1">KARE BAŞLIĞI</label>
                  <input
                    type="text"
                    required
                    value={photoTitle}
                    onChange={(e) => setPhotoTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-mono text-xs text-white/70 mb-1">FOTOĞRAFÇI</label>
                    <input
                      type="text"
                      required
                      value={photoAuthor}
                      onChange={(e) => setPhotoAuthor(e.target.value)}
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-xs text-white/70 mb-1">EXIF</label>
                    <input
                      type="text"
                      value={photoExif}
                      onChange={(e) => setPhotoExif(e.target.value)}
                      placeholder="35mm • f/2.8"
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-mono text-xs text-white/70 mb-1">HİKÂYE</label>
                  <textarea
                    rows="3"
                    required
                    value={photoStory}
                    onChange={(e) => setPhotoStory(e.target.value)}
                    className="w-full px-3 py-2 bg-black border border-white/25 font-serif text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-white text-black font-mono text-xs font-bold uppercase hover:bg-amber-400"
                >
                  + BÖLÜME EKLE
                </button>
              </div>
            </form>
          )}

          {tab === 'manage' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeIssue.chapter.photos.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 p-2.5 border border-white/15 bg-black">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={p.image} alt="" className="w-12 h-12 object-cover shrink-0" />
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-bold truncate">{p.title}</div>
                      <div className="font-mono text-[10px] text-white/50 truncate">{p.author}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(p.id)}
                    className="px-2.5 py-1 border border-red-500/40 text-red-400 font-mono text-[10px] hover:bg-red-500 hover:text-white"
                  >
                    SİL
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'issues' && (
            <div className="space-y-5">
              <form onSubmit={handleCreateIssue} className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 border border-amber-400/40 bg-amber-400/5">
                <input
                  type="text"
                  required
                  placeholder="YENİ SAYI ADI (Örn: GECE)"
                  value={newIssueTitle}
                  onChange={(e) => setNewIssueTitle(e.target.value)}
                  className="px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                />
                <input
                  type="text"
                  placeholder="TARİH (Örn: OCAK 2027)"
                  value={newIssueDate}
                  onChange={(e) => setNewIssueDate(e.target.value)}
                  className="px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                />
                <input
                  type="text"
                  placeholder="GRAFİTİ ALT SÖZÜ"
                  value={newIssueTag}
                  onChange={(e) => setNewIssueTag(e.target.value)}
                  className="px-3 py-2 bg-black border border-white/25 font-mono text-xs"
                />
                <textarea
                  rows="2"
                  placeholder="Manifesto..."
                  value={newIssueManifesto}
                  onChange={(e) => setNewIssueManifesto(e.target.value)}
                  className="md:col-span-3 px-3 py-2 bg-black border border-white/25 font-serif text-base"
                />
                <button
                  type="submit"
                  className="md:col-span-3 py-2 bg-amber-400 text-black font-mono text-xs font-bold uppercase"
                >
                  + YENİ SAYI OLUŞTUR
                </button>
              </form>

              <div className="space-y-2">
                {state.issues.map((iss) => (
                  <div key={iss.id} className="flex items-center justify-between p-3 border border-white/15 bg-black">
                    <span className="font-mono text-xs">
                      <strong>{iss.meta.issueNumber}</strong> — {iss.meta.coverTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectIssue(iss.id)}
                      className="px-3 py-1 bg-white text-black font-mono text-[10px] font-bold uppercase"
                    >
                      SAYIYA GEÇ
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'music' && (
            <div className="space-y-4">
              <p className="font-mono text-xs text-white/70">
                Not: Mobilde kesintisiz otomatik başlama için doğrudan <strong>.mp3 ses dosyası URL'si</strong> önerilir. Boş bırakırsanız MONO'nun dahili sergi tınısı çalar.
              </p>
              <input
                type="text"
                value={musicUrlInput}
                onChange={(e) => setMusicUrlInput(e.target.value)}
                placeholder="https://.../sergi-muzigi.mp3 veya YouTube linki"
                className="w-full px-3 py-2.5 bg-black border border-white/25 font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleSaveMusic}
                className="px-5 py-2.5 bg-emerald-500 text-black font-mono text-xs font-bold uppercase"
              >
                MÜZİĞİ KAYDET
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
