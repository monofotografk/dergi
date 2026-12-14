import React, { useEffect, useState } from 'react';
import { DEFAULT_DATA } from '../data/defaultData';

function compressImage(file, maxWidth = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function generateStrongPassword(length = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#';
  const array = new Uint32Array(length);
  window.crypto.getRandomValues(array);
  let pass = 'MONO-';
  for (let i = 0; i < length; i++) {
    pass += chars[array[i] % chars.length];
  }
  return pass;
}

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

export default function StudioModal({
  isOpen,
  onClose,
  state,
  activeIssue,
  onUpdateState,
  onSelectIssue,
  onToggleWriteLock,
  onExportHtml,
}) {
  const [activeTab, setActiveTab] = useState('photos');

  const [photoFile, setPhotoFile] = useState(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoAuthor, setPhotoAuthor] = useState('');
  const [photoExif, setPhotoExif] = useState('');
  const [photoStory, setPhotoStory] = useState('');

  const [editingPhotoId, setEditingPhotoId] = useState(null);
  const [editPhotoTitle, setEditPhotoTitle] = useState('');
  const [editPhotoAuthor, setEditPhotoAuthor] = useState('');
  const [editPhotoExif, setEditPhotoExif] = useState('');
  const [editPhotoStory, setEditPhotoStory] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editPhotoFile, setEditPhotoFile] = useState(null);

  const [newIssueTitle, setNewIssueTitle] = useState('');
  const [newIssueDate, setNewIssueDate] = useState('');
  const [newIssueTag, setNewIssueTag] = useState('');
  const [newIssueManifesto, setNewIssueManifesto] = useState('');

  const [editIssueNumber, setEditIssueNumber] = useState('');
  const [editIssueDate, setEditIssueDate] = useState('');
  const [editCoverTitle, setEditCoverTitle] = useState('');
  const [editGraffitiTag, setEditGraffitiTag] = useState('');
  const [editManifesto, setEditManifesto] = useState('');
  const [editCoverImage, setEditCoverImage] = useState('');
  const [editCoverCredit, setEditCoverCredit] = useState('');
  const [editCoverFile, setEditCoverFile] = useState(null);
  const [editMusicUrl, setEditMusicUrl] = useState('');
  const [pendingMusicDataUrl, setPendingMusicDataUrl] = useState(null);
  const [pendingMusicName, setPendingMusicName] = useState('');
  const [editPassword, setEditPassword] = useState('');

  useEffect(() => {
    if (!isOpen || !activeIssue) return;
    const meta = activeIssue.meta || {};
    setEditIssueNumber(meta.issueNumber || '');
    setEditIssueDate(meta.issueDate || '');
    setEditCoverTitle(meta.coverTitle || '');
    setEditGraffitiTag(meta.graffitiTagline || '');
    setEditManifesto(meta.manifesto || '');
    setEditCoverImage(meta.coverImage || '');
    setEditCoverCredit(meta.coverCredit || 'KAPAK KARESİ // MONO ARŞİV');
    setEditCoverFile(null);
    const isDataMusic = (meta.musicUrl || '').startsWith('data:');
    setEditMusicUrl(isDataMusic ? '' : meta.musicUrl || '');
    setPendingMusicDataUrl(null);
    setPendingMusicName(meta.musicName || '');
    setEditPassword(state.editorPassword || '');
    setEditingPhotoId(null);
  }, [isOpen, activeIssue, state.editorPassword]);

  if (!isOpen || !activeIssue) return null;

  const meta = activeIssue.meta || {};
  const chapter = activeIssue.chapter || { code: '01', title: 'ESNAF', photos: [] };
  const photos = chapter.photos || [];
  const sortedIssues = getSortedIssues(state.issues);
  const isWriteEnabled = Boolean(state.studioWriteEnabled);

  const handleAddPhoto = async (e) => {
    e.preventDefault();
    let finalImage = photoUrl.trim();
    if (photoFile) {
      finalImage = await compressImage(photoFile, 1200, 0.78);
    }
    if (!finalImage) {
      alert('Lütfen bir fotoğraf dosyası seçin veya görsel bağlantısı girin.');
      return;
    }

    const next = JSON.parse(JSON.stringify(state));
    const targetIssue = next.issues.find((i) => i.id === activeIssue.id);
    if (!targetIssue) return;
    if (!targetIssue.chapter) {
      targetIssue.chapter = {
        id: `ch-${targetIssue.code || '01'}-main`,
        code: targetIssue.code || '01',
        title: targetIssue.meta?.coverTitle || 'ESNAF',
        subtitle: '',
        photos: [],
      };
    }

    targetIssue.chapter.photos.push({
      id: 'p-' + Date.now(),
      title: photoTitle.trim(),
      author: photoAuthor.trim(),
      exif: photoExif.trim(),
      story: photoStory.trim(),
      image: finalImage,
    });

    await onUpdateState(next);
    setPhotoFile(null);
    setPhotoUrl('');
    setPhotoTitle('');
    setPhotoAuthor('');
    setPhotoExif('');
    setPhotoStory('');
    alert('Fotoğraf seçkiye eklendi!');
  };

  const handleStartEditPhoto = (photo) => {
    setEditingPhotoId(photo.id);
    setEditPhotoTitle(photo.title || '');
    setEditPhotoAuthor(photo.author || '');
    setEditPhotoExif(photo.exif || '');
    setEditPhotoStory(photo.story || '');
    setEditPhotoUrl((photo.image || '').startsWith('data:') ? '' : photo.image || '');
    setEditPhotoFile(null);
  };

  const handleCancelEditPhoto = () => {
    setEditingPhotoId(null);
    setEditPhotoTitle('');
    setEditPhotoAuthor('');
    setEditPhotoExif('');
    setEditPhotoStory('');
    setEditPhotoUrl('');
    setEditPhotoFile(null);
  };

  const handleSaveEditedPhoto = async (e, photoId) => {
    e.preventDefault();
    const next = JSON.parse(JSON.stringify(state));
    const targetIssue = next.issues.find((i) => i.id === activeIssue.id);
    if (!targetIssue?.chapter?.photos) return;

    const idx = targetIssue.chapter.photos.findIndex((p) => p.id === photoId);
    if (idx === -1) return;

    const existing = targetIssue.chapter.photos[idx];
    let nextImage = existing.image;
    if (editPhotoFile) {
      nextImage = await compressImage(editPhotoFile, 1200, 0.78);
    } else if (editPhotoUrl.trim()) {
      nextImage = editPhotoUrl.trim();
    }

    targetIssue.chapter.photos[idx] = {
      ...existing,
      title: editPhotoTitle.trim(),
      author: editPhotoAuthor.trim(),
      exif: editPhotoExif.trim(),
      story: editPhotoStory.trim(),
      image: nextImage,
    };

    await onUpdateState(next);
    setEditingPhotoId(null);
    setEditPhotoFile(null);
    alert('Kare bilgileri güncellendi.');
  };

  const handleMovePhoto = async (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= photos.length) return;

    const next = JSON.parse(JSON.stringify(state));
    const targetIssue = next.issues.find((i) => i.id === activeIssue.id);
    if (!targetIssue?.chapter?.photos) return;

    const list = targetIssue.chapter.photos;
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    await onUpdateState(next);
  };

  const handleDeletePhoto = async (photoId) => {
    const next = JSON.parse(JSON.stringify(state));
    const targetIssue = next.issues.find((i) => i.id === activeIssue.id);
    if (!targetIssue?.chapter?.photos) return;
    targetIssue.chapter.photos = targetIssue.chapter.photos.filter((p) => p.id !== photoId);
    if (editingPhotoId === photoId) {
      setEditingPhotoId(null);
    }
    await onUpdateState(next);
  };

  const handleResetDefault = async () => {
    if (!confirm('Tüm sayılar ve yerel değişiklikler silinip varsayılan ilk sayıya dönülecek. Emin misiniz?')) {
      return;
    }
    const clone = JSON.parse(JSON.stringify(DEFAULT_DATA));
    await onUpdateState(clone);
  };

  const handleCreateIssue = async (e) => {
    e.preventDefault();
    const maxExistingNum = state.issues.reduce((max, iss) => {
      const parsed = parseInt(iss.code, 10);
      return !isNaN(parsed) && parsed > max ? parsed : max;
    }, 0);
    const nextNum = Math.max(state.issues.length, maxExistingNum) + 1;
    const padded = String(nextNum).padStart(2, '0');
    const titleUpper = newIssueTitle.trim().toUpperCase();
    const dateUpper = newIssueDate.trim().toUpperCase() || '2027';
    const tagVal = newIssueTag.trim() || '"Yeni kadraj, yeni sokak..."';
    const manifestoVal = newIssueManifesto.trim() || 'MONO Fotoğrafçılık Kulübü arşivinin yeni sayısı.';
    const newIssueId = `issue-${padded}-${Date.now()}`;

    const newIssue = {
      id: newIssueId,
      code: padded,
      meta: {
        issueNumber: `SAYI ${padded}`,
        issueDate: dateUpper,
        contactCode: `#MN-2027-${padded}`,
        coverTitle: titleUpper,
        graffitiTagline: tagVal,
        manifesto: manifestoVal,
        coverImage: meta.coverImage || DEFAULT_DATA.issues[0].meta.coverImage,
        coverCredit: `KAPAK KARESİ // SAYI ${padded}`,
        musicUrl: '',
        musicName: '',
      },
      chapter: {
        id: `ch-${padded}-${titleUpper.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'bolum'}`,
        code: padded,
        title: titleUpper,
        subtitle: `${titleUpper} seçkisine ait tüm fotoğraflar ve çekim hikâyeleri`,
        photos: [],
      },
    };

    const next = JSON.parse(JSON.stringify(state));
    next.issues.push(newIssue);
    next.activeIssueId = newIssueId;
    await onUpdateState(next);
    if (onSelectIssue) onSelectIssue(newIssueId);

    setNewIssueTitle('');
    setNewIssueDate('');
    setNewIssueTag('');
    setNewIssueManifesto('');
    alert(`SAYI ${padded} (${titleUpper}) tek bölümle oluşturuldu! Önceki sayılarınız arşivde duruyor.`);
  };

  const handleDeleteIssue = async (delId) => {
    if (state.issues.length <= 1) return;
    const next = JSON.parse(JSON.stringify(state));
    next.issues = next.issues.filter((i) => i.id !== delId);
    if (next.activeIssueId === delId) {
      next.activeIssueId = next.issues[0].id;
    }
    await onUpdateState(next);
  };

  const handleCoverFileChange = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      setEditCoverFile(null);
      return;
    }
    setEditCoverFile(file);
    const compressed = await compressImage(file, 1280, 0.8);
    setEditCoverImage(compressed);
  };

  const handleMusicFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      setPendingMusicDataUrl(null);
      return;
    }
    const maxAudioBytes = 4 * 1024 * 1024;
    if (file.size > maxAudioBytes) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      const proceed = confirm(
        `Seçtiğiniz ses dosyası (${sizeMb} MB) oldukça büyük ve hafızayı/dosya boyutunu hızla doldurabilir. Mümkünse YouTube veya harici ses bağlantısı kullanmanız önerilir. Yine de devam etmek istiyor musunuz?`
      );
      if (!proceed) {
        e.target.value = '';
        setPendingMusicDataUrl(null);
        return;
      }
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setPendingMusicDataUrl(ev.target.result);
      setPendingMusicName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const buildUpdatedCoverState = async () => {
    const next = JSON.parse(JSON.stringify(state));
    const targetIssue = next.issues.find((i) => i.id === activeIssue.id);
    if (!targetIssue) return next;

    let finalCoverImage = editCoverImage.trim() || targetIssue.meta.coverImage;
    if (editCoverFile) {
      finalCoverImage = await compressImage(editCoverFile, 1280, 0.8);
    }

    targetIssue.meta.issueNumber = editIssueNumber.trim() || targetIssue.meta.issueNumber;
    targetIssue.meta.issueDate = editIssueDate.trim() || targetIssue.meta.issueDate;
    targetIssue.meta.coverTitle = editCoverTitle.trim() || targetIssue.meta.coverTitle;
    targetIssue.meta.graffitiTagline = editGraffitiTag.trim();
    targetIssue.meta.manifesto = editManifesto.trim();
    targetIssue.meta.coverImage = finalCoverImage;
    targetIssue.meta.coverCredit = editCoverCredit.trim() || `KAPAK KARESİ // ${targetIssue.meta.issueNumber}`;

    if (targetIssue.chapter) {
      targetIssue.chapter.title = targetIssue.meta.coverTitle;
    }

    if (pendingMusicDataUrl) {
      targetIssue.meta.musicUrl = pendingMusicDataUrl;
      targetIssue.meta.musicName = pendingMusicName || 'Yüklenen ses dosyası';
    } else if (editMusicUrl.trim()) {
      targetIssue.meta.musicUrl = editMusicUrl.trim();
      targetIssue.meta.musicName = editMusicUrl.trim();
    } else if (!(targetIssue.meta.musicUrl || '').startsWith('data:')) {
      targetIssue.meta.musicUrl = '';
      targetIssue.meta.musicName = '';
    }

    if (editPassword.trim()) {
      next.editorPassword = editPassword.trim();
    }

    return next;
  };

  const handleSaveCoverSettings = async (e) => {
    e.preventDefault();
    const next = await buildUpdatedCoverState();
    await onUpdateState(next);
    setEditCoverFile(null);
    setPendingMusicDataUrl(null);
    alert('Sayı ayarları ve sergi müziği güncellendi.');
  };

  const handleClearMusic = async () => {
    const next = JSON.parse(JSON.stringify(state));
    const targetIssue = next.issues.find((i) => i.id === activeIssue.id);
    if (!targetIssue) return;
    targetIssue.meta.musicUrl = '';
    targetIssue.meta.musicName = '';
    setPendingMusicDataUrl(null);
    setPendingMusicName('');
    setEditMusicUrl('');
    await onUpdateState(next);
    alert(`${targetIssue.meta.issueNumber} için özel müzik kaldırıldı.`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 text-white flex items-center justify-center p-2 sm:p-6 backdrop-blur-md">
      <div className="max-w-5xl w-full max-h-[92dvh] flex flex-col border border-white/25 bg-neutral-950 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/15 flex flex-wrap items-center justify-between gap-3 bg-neutral-900 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="px-2 py-0.5 bg-amber-400 text-black font-mono text-[11px] font-bold uppercase">
              EDİTÖR STÜDYOSU
            </span>
            <span className="font-mono text-xs text-amber-300 font-bold">
              {meta.issueNumber} // {meta.coverTitle}
            </span>
            {onToggleWriteLock && (
              <button
                type="button"
                onClick={() => onToggleWriteLock(!isWriteEnabled)}
                className={`px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider border transition ${
                  isWriteEnabled
                    ? 'border-emerald-400 bg-emerald-500 text-black hover:bg-emerald-400'
                    : 'border-white/25 bg-black text-white/75 hover:border-amber-400 hover:text-amber-300'
                }`}
              >
                {isWriteEnabled ? 'YAZMA AÇIK (KİLİTLE)' : 'YAZMA KİLİTLİ (AÇ)'}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onExportHtml && (
              <button
                type="button"
                onClick={onExportHtml}
                className="px-4 py-2 bg-emerald-500 text-black font-mono text-xs font-bold uppercase tracking-wider hover:bg-emerald-400 transition flex items-center gap-1.5"
              >
                <span>⬇ YAYINLA (index.html İNDİR)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 border border-white/25 font-mono text-xs uppercase hover:bg-white hover:text-black transition"
            >
              ✕ KAPAT
            </button>
          </div>
        </div>

        <div className="flex flex-wrap border-b border-white/15 font-mono text-xs uppercase bg-black shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('photos')}
            className={`px-4 py-3 border-b-2 transition ${
              activeTab === 'photos'
                ? 'border-amber-400 text-amber-400 font-bold'
                : 'border-transparent text-white/60 hover:text-white'
            }`}
          >
            1. FOTOĞRAF EKLE
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`px-4 py-3 border-b-2 transition ${
              activeTab === 'manage'
                ? 'border-amber-400 text-amber-400 font-bold'
                : 'border-transparent text-white/60 hover:text-white'
            }`}
          >
            2. MEVCUT KARELER
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('issues')}
            className={`px-4 py-3 border-b-2 transition ${
              activeTab === 'issues'
                ? 'border-amber-400 text-amber-400 font-bold'
                : 'border-transparent text-white/60 hover:text-white'
            }`}
          >
            3. SAYILAR / YENİ SAYI (+)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cover')}
            className={`px-4 py-3 border-b-2 transition ${
              activeTab === 'cover'
                ? 'border-amber-400 text-amber-400 font-bold'
                : 'border-transparent text-white/60 hover:text-white'
            }`}
          >
            4. KAPAK & PAROLA
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto overscroll-contain space-y-6 flex-1">
          {activeTab === 'photos' && (
            <div className="space-y-5">
              <p className="font-mono text-xs text-amber-300/90">
                Eklediğiniz fotoğraf doğrudan{' '}
                <strong>
                  {meta.issueNumber} // {chapter.title}
                </strong>{' '}
                bölümüne eklenir.
              </p>
              <form onSubmit={handleAddPhoto} className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-4">
                  <div>
                    <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                      FOTOĞRAF YÜKLE (BİLGİSAYARDAN)
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white file:mr-3 file:py-1 file:px-3 file:border-0 file:bg-white file:text-black file:font-mono file:text-xs file:uppercase cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                      VEYA GÖRSEL URL ADRESİ
                    </label>
                    <input
                      type="url"
                      value={photoUrl}
                      onChange={(e) => setPhotoUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                      KARE BAŞLIĞI
                    </label>
                    <input
                      type="text"
                      required
                      value={photoTitle}
                      onChange={(e) => setPhotoTitle(e.target.value)}
                      placeholder="Örn: Sabah Çayı ve Demir Kepenk"
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                        FOTOĞRAFÇI ADI
                      </label>
                      <input
                        type="text"
                        required
                        value={photoAuthor}
                        onChange={(e) => setPhotoAuthor(e.target.value)}
                        placeholder="Ad Soyad"
                        className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                        EXIF / ÇEKİM NOTU
                      </label>
                      <input
                        type="text"
                        value={photoExif}
                        onChange={(e) => setPhotoExif(e.target.value)}
                        placeholder="50mm • f/2.8 • 1/250s"
                        className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                      FOTOĞRAF HİKÂYESİ / NOTU
                    </label>
                    <textarea
                      rows="4"
                      required
                      value={photoStory}
                      onChange={(e) => setPhotoStory(e.target.value)}
                      placeholder="Bu karenin ardındaki kısa hikâyeyi yazın..."
                      className="w-full px-3 py-2 bg-black border border-white/25 font-serif text-base text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-white text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-amber-400 transition"
                  >
                    + BÖLÜME FOTOĞRAF EKLE
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'manage' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="font-mono text-xs text-white/65">
                  Kareleri düzenleyebilir, ↑ / ↓ butonlarıyla sıralayabilir veya silebilirsiniz.
                </p>
                <button
                  type="button"
                  onClick={handleResetDefault}
                  className="px-3 py-1.5 border border-red-500/50 text-red-400 font-mono text-[11px] uppercase hover:bg-red-500 hover:text-white transition"
                >
                  TÜM ARŞİVİ VARSAYILANA DÖNDÜR
                </button>
              </div>
              <div className="space-y-2.5">
                {photos.map((p, idx) => {
                  const isEditing = editingPhotoId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="p-2.5 border border-white/15 bg-black space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-[11px] text-amber-400 font-bold w-6 text-center shrink-0">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <img src={p.image} alt="" className="w-12 h-12 object-cover shrink-0" />
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-bold truncate">{p.title}</div>
                            <div className="font-mono text-[10px] text-white/50 truncate">
                              {chapter.title} • {p.author}
                              {p.exif ? ` • ${p.exif}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? handleCancelEditPhoto() : handleStartEditPhoto(p)
                            }
                            className={`px-2.5 py-1 border font-mono text-[10px] uppercase transition ${
                              isEditing
                                ? 'border-amber-400 bg-amber-400 text-black font-bold'
                                : 'border-white/25 text-white hover:border-amber-400 hover:text-amber-300'
                            }`}
                          >
                            {isEditing ? 'VAZGEÇ' : 'DÜZENLE'}
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMovePhoto(idx, 'up')}
                            title="Yukarı taşı"
                            className="px-2 py-1 border border-white/20 font-mono text-xs text-white hover:border-amber-400 hover:text-amber-300 disabled:opacity-25 disabled:pointer-events-none transition"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={idx === photos.length - 1}
                            onClick={() => handleMovePhoto(idx, 'down')}
                            title="Aşağı taşı"
                            className="px-2 py-1 border border-white/20 font-mono text-xs text-white hover:border-amber-400 hover:text-amber-300 disabled:opacity-25 disabled:pointer-events-none transition"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePhoto(p.id)}
                            className="px-2.5 py-1 border border-red-500/40 text-red-400 font-mono text-[10px] uppercase hover:bg-red-500 hover:text-white transition"
                          >
                            SİL
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={(e) => handleSaveEditedPhoto(e, p.id)}
                          className="pt-3 border-t border-white/15 grid grid-cols-1 md:grid-cols-2 gap-3"
                        >
                          <div>
                            <label className="block font-mono text-[10px] uppercase text-white/65 mb-1">
                              KARE BAŞLIĞI
                            </label>
                            <input
                              type="text"
                              required
                              value={editPhotoTitle}
                              onChange={(e) => setEditPhotoTitle(e.target.value)}
                              className="w-full px-3 py-2 bg-neutral-950 border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block font-mono text-[10px] uppercase text-white/65 mb-1">
                                FOTOĞRAFÇI ADI
                              </label>
                              <input
                                type="text"
                                required
                                value={editPhotoAuthor}
                                onChange={(e) => setEditPhotoAuthor(e.target.value)}
                                className="w-full px-3 py-2 bg-neutral-950 border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                              />
                            </div>
                            <div>
                              <label className="block font-mono text-[10px] uppercase text-white/65 mb-1">
                                EXIF / ÇEKİM NOTU
                              </label>
                              <input
                                type="text"
                                value={editPhotoExif}
                                onChange={(e) => setEditPhotoExif(e.target.value)}
                                className="w-full px-3 py-2 bg-neutral-950 border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block font-mono text-[10px] uppercase text-white/65 mb-1">
                              YENİ FOTOĞRAF DOSYASI (OPSİYONEL)
                            </label>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => setEditPhotoFile(e.target.files?.[0] || null)}
                              className="w-full px-2.5 py-1.5 bg-neutral-950 border border-white/25 font-mono text-[11px] text-white file:mr-2 file:py-1 file:px-2.5 file:border-0 file:bg-amber-400 file:text-black file:font-mono file:text-[10px] file:font-bold file:uppercase cursor-pointer"
                            />
                          </div>

                          <div>
                            <label className="block font-mono text-[10px] uppercase text-white/65 mb-1">
                              VEYA YENİ GÖRSEL URL ADRESİ (OPSİYONEL)
                            </label>
                            <input
                              type="text"
                              value={editPhotoUrl}
                              onChange={(e) => setEditPhotoUrl(e.target.value)}
                              placeholder="https://..."
                              className="w-full px-3 py-2 bg-neutral-950 border border-white/25 font-mono text-xs text-white focus:outline-none focus:border-amber-400"
                            />
                          </div>

                          <div className="md:col-span-2">
                            <label className="block font-mono text-[10px] uppercase text-white/65 mb-1">
                              FOTOĞRAF HİKÂYESİ / NOTU
                            </label>
                            <textarea
                              rows="3"
                              required
                              value={editPhotoStory}
                              onChange={(e) => setEditPhotoStory(e.target.value)}
                              className="w-full px-3 py-2 bg-neutral-950 border border-white/25 font-serif text-base text-white focus:outline-none focus:border-amber-400"
                            />
                          </div>

                          <div className="md:col-span-2 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={handleCancelEditPhoto}
                              className="px-3.5 py-2 border border-white/25 font-mono text-xs uppercase text-white/75 hover:text-white transition"
                            >
                              İPTAL
                            </button>
                            <button
                              type="submit"
                              className="px-4 py-2 bg-amber-400 text-black font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300 transition"
                            >
                              DEĞİŞİKLİKLERİ KAYDET
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'issues' && (
            <div className="space-y-6">
              <div className="p-4 border border-amber-400/40 bg-amber-400/5 space-y-4">
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-amber-400">
                  + YENİ SAYI AÇ (TEK BÖLÜMLE OLUŞTURULUR, ÖNCEKİ SAYILAR SİLİNMEZ)
                </h3>
                <form onSubmit={handleCreateIssue} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-white/70 mb-1">
                      YENİ SAYI & BÖLÜM ADI
                    </label>
                    <input
                      type="text"
                      required
                      value={newIssueTitle}
                      onChange={(e) => setNewIssueTitle(e.target.value)}
                      placeholder="Örn: GECE VARDİYASI"
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-white/70 mb-1">
                      TARİH
                    </label>
                    <input
                      type="text"
                      value={newIssueDate}
                      onChange={(e) => setNewIssueDate(e.target.value)}
                      placeholder="Örn: OCAK 2027"
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] uppercase text-white/70 mb-1">
                      GRAFİTİ ALT SÖZÜ
                    </label>
                    <input
                      type="text"
                      value={newIssueTag}
                      onChange={(e) => setNewIssueTag(e.target.value)}
                      placeholder="Örn: Sokak lambalarının altında..."
                      className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block font-mono text-[11px] uppercase text-white/70 mb-1">
                      SAYI MANİFESTOSU
                    </label>
                    <textarea
                      rows="2"
                      value={newIssueManifesto}
                      onChange={(e) => setNewIssueManifesto(e.target.value)}
                      placeholder="Bu sayının çıkış amacını kısaca yazın..."
                      className="w-full px-3 py-2 bg-black border border-white/25 font-serif text-base text-white"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-amber-400 text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-amber-300 transition"
                    >
                      + YENİ SAYIYI ARŞİVE EKLE VE GEÇ
                    </button>
                  </div>
                </form>
              </div>

              <div className="space-y-3">
                <h4 className="font-mono text-xs uppercase text-white/70">KAYITLI SAYILAR</h4>
                <div className="space-y-2">
                  {sortedIssues.map((iss) => {
                    const isCurrent = iss.id === activeIssue.id;
                    return (
                      <div
                        key={iss.id}
                        className={`flex items-center justify-between gap-3 p-3 border ${
                          isCurrent ? 'border-amber-400 bg-amber-400/10' : 'border-white/15 bg-black'
                        }`}
                      >
                        <div>
                          <span className="font-mono text-xs font-bold text-amber-300">
                            {iss.meta.issueNumber}
                          </span>
                          <span className="font-mono text-xs uppercase ml-2">
                            {iss.meta.coverTitle}
                          </span>
                          <span className="font-mono text-[11px] text-white/50 ml-2">
                            ({iss.meta.issueDate})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {!isCurrent ? (
                            <button
                              type="button"
                              onClick={() => onSelectIssue && onSelectIssue(iss.id)}
                              className="px-3 py-1 bg-white text-black font-mono text-[10px] font-bold uppercase"
                            >
                              SAYIYA GEÇ
                            </button>
                          ) : (
                            <span className="font-mono text-[10px] text-amber-400 uppercase">
                              AKTİF SAYI
                            </span>
                          )}
                          {state.issues.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteIssue(iss.id)}
                              className="px-2.5 py-1 border border-red-500/40 text-red-400 font-mono text-[10px] uppercase hover:bg-red-500 hover:text-white"
                            >
                              SİL
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'cover' && (
            <form onSubmit={handleSaveCoverSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                  SAYI ETİKETİ
                </label>
                <input
                  type="text"
                  value={editIssueNumber}
                  onChange={(e) => setEditIssueNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white"
                />
              </div>

              <div>
                <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                  TARİH
                </label>
                <input
                  type="text"
                  value={editIssueDate}
                  onChange={(e) => setEditIssueDate(e.target.value)}
                  className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white"
                />
              </div>

              <div>
                <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                  ANA TEMA & BÖLÜM BAŞLIĞI
                </label>
                <input
                  type="text"
                  value={editCoverTitle}
                  onChange={(e) => setEditCoverTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white"
                />
              </div>

              <div>
                <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                  GRAFİTİ ALT SÖZÜ
                </label>
                <input
                  type="text"
                  value={editGraffitiTag}
                  onChange={(e) => setEditGraffitiTag(e.target.value)}
                  className="w-full px-3 py-2 bg-black border border-white/25 font-mono text-xs text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-mono text-xs uppercase text-white/70 mb-1.5">
                  KAPAK MANİFESTO METNİ
                </label>
                <textarea
                  rows="3"
                  value={editManifesto}
                  onChange={(e) => setEditManifesto(e.target.value)}
                  className="w-full px-3 py-2 bg-black border border-white/25 font-serif text-base text-white"
                />
              </div>

              <div className="p-4 border border-amber-400/35 bg-black space-y-3">
                <label className="block font-mono text-xs uppercase text-amber-400">
                  KAPAK FOTOĞRAFI YÜKLE (OPSİYONEL)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverFileChange}
                  className="w-full px-3 py-2 bg-neutral-950 border border-white/25 font-mono text-xs text-white file:mr-3 file:py-1 file:px-3 file:border-0 file:bg-amber-400 file:text-black file:font-mono file:text-[10px] file:font-bold file:uppercase cursor-pointer"
                />
                <div>
                  <label className="block font-mono text-[10px] uppercase text-white/60 mb-1">
                    VEYA KAPAK GÖRSEL URL ADRESİ
                  </label>
                  <input
                    type="text"
                    value={editCoverImage.startsWith('data:') ? '' : editCoverImage}
                    onChange={(e) => setEditCoverImage(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 bg-neutral-950 border border-white/20 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-white/60 mb-1">
                    KAPAK KREDİ ETİKETİ
                  </label>
                  <input
                    type="text"
                    value={editCoverCredit}
                    onChange={(e) => setEditCoverCredit(e.target.value)}
                    placeholder="KAPAK KARESİ // MONO ARŞİV"
                    className="w-full px-3 py-2 bg-neutral-950 border border-white/20 font-mono text-xs text-white"
                  />
                </div>
                {editCoverImage && (
                  <div className="flex items-center gap-3 pt-1">
                    <img
                      src={editCoverImage}
                      alt="Kapak Önizleme"
                      className="w-16 h-20 object-cover border border-white/20 shrink-0"
                    />
                    <span className="font-mono text-[10px] text-white/65">
                      {editCoverFile ? `Seçilen dosya: ${editCoverFile.name}` : 'Mevcut kapak görseli'}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-4 border border-white/20 bg-black space-y-3">
                <label className="block font-mono text-xs uppercase text-emerald-400">
                  BU SAYIYA ÖZEL MÜZİK (YOUTUBE / MP3 / URL)
                </label>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-white/60 mb-1">
                    YOUTUBE LİNKİ VEYA SES BAĞLANTISI (URL)
                  </label>
                  <input
                    type="text"
                    value={editMusicUrl}
                    onChange={(e) => setEditMusicUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... veya https://.../parca.mp3"
                    className="w-full px-3 py-2 bg-neutral-950 border border-white/20 font-mono text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-white/60 mb-1">
                    VEYA BİLGİSAYARDAN SES DOSYASI YÜKLE
                  </label>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleMusicFileChange}
                    className="w-full px-3 py-1.5 bg-neutral-950 border border-white/20 font-mono text-xs text-white file:mr-2 file:py-1 file:px-2.5 file:border-0 file:bg-white/15 file:text-white file:font-mono file:text-[10px] file:uppercase cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[10px] text-emerald-400 truncate">
                    {pendingMusicDataUrl
                      ? `Seçilen dosya (${meta.issueNumber}): ${pendingMusicName}`
                      : meta.musicUrl
                        ? `Aktif sergi müziği (${meta.issueNumber}): ${meta.musicName || meta.musicUrl}`
                        : `${meta.issueNumber} için özel müzik yok (varsayılan sergi müziği çalar)`}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearMusic}
                    className="px-2.5 py-1 border border-red-500/40 text-red-400 font-mono text-[10px] uppercase hover:bg-red-500 hover:text-white transition shrink-0"
                  >
                    MÜZİĞİ KALDIR
                  </button>
                </div>
              </div>

              <div className="md:col-span-2 p-4 border border-white/20 bg-black space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="block font-mono text-xs uppercase text-amber-400">
                    EDİTÖR PAROLASI OLUŞTUR / GÜNCELLE
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditPassword(generateStrongPassword(10))}
                      className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-white/25 font-mono text-[10px] uppercase text-amber-300 transition"
                    >
                      🎲 RASTGELE PAROLA ÜRET
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(editPassword);
                          alert('Parola panoya kopyalandı.');
                        } catch (_) {
                          alert('Parola: ' + editPassword);
                        }
                      }}
                      className="px-2.5 py-1 bg-white/10 hover:bg-white/20 border border-white/25 font-mono text-[10px] uppercase text-white transition"
                    >
                      KOPYALA
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-neutral-950 border border-amber-400/50 font-mono text-xs text-amber-400"
                />
                <p className="text-[11px] font-mono text-white/50">
                  Supabase Auth girişinde yetkili editör hesabınızın e-postası ve Supabase şifresi kullanılır.
                </p>
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-amber-400 text-black font-mono text-xs font-bold uppercase tracking-widest hover:bg-amber-300 transition"
                >
                  SAYI KAPAK VE PAROLA AYARLARINI KAYDET
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
