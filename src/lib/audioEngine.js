export function extractYouTubeId(urlStr) {
  if (!urlStr) return '';
  const trimmed = urlStr.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
    /(?:music\.youtube\.com\/watch\?.*v=)([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const rx of patterns) {
    const m = trimmed.match(rx);
    if (m?.[1]) return m[1];
  }
  return '';
}

class ExhibitionAudioEngine {
  constructor() {
    this.audioEl = null;
    this.audioCtx = null;
    this.chordTimer = null;
    this.nodes = [];
    this.isPlaying = false;
  }

  unlockOnUserGesture() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx && !this.audioCtx) {
        this.audioCtx = new Ctx();
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
    } catch (_) {}

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.loop = true;
      this.audioEl.preload = 'auto';
      this.audioEl.setAttribute('playsinline', '');
      this.audioEl.setAttribute('webkit-playsinline', '');
    }
  }

  startSynth() {
    this.stopSynth();
    this.unlockOnUserGesture();
    if (!this.audioCtx) return;

    const ctx = this.audioCtx;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.24, ctx.currentTime + 1.2);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(680, ctx.currentTime);
    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    const chords = [
      [174.61, 207.65, 261.63, 311.13, 392.0],
      [138.59, 174.61, 207.65, 261.63, 349.23],
      [207.65, 261.63, 311.13, 392.0, 466.16],
      [155.56, 196.0, 233.08, 261.63, 311.13],
    ];
    const bassNotes = [87.31, 69.3, 103.83, 77.78];
    let step = 0;

    const playPad = () => {
      if (!this.audioCtx || this.audioCtx.state === 'closed') return;
      const now = ctx.currentTime;
      const chord = chords[step % chords.length];
      const bassFreq = bassNotes[step % bassNotes.length];

      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.22, now + 0.35);
      bassGain.gain.exponentialRampToValueAtTime(0.0008, now + 4.2);
      bassOsc.connect(bassGain);
      bassGain.connect(lowpass);
      bassOsc.start(now);
      bassOsc.stop(now + 4.3);

      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const voiceGain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        const peak = 0.085 / (1 + idx * 0.12);
        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(peak, now + 0.25);
        voiceGain.gain.exponentialRampToValueAtTime(0.0006, now + 4.1);
        osc.connect(voiceGain);
        voiceGain.connect(lowpass);
        osc.start(now);
        osc.stop(now + 4.2);
      });

      step++;
    };

    playPad();
    this.chordTimer = setInterval(playPad, 4200);
    this.nodes = [masterGain, lowpass];
    this.isPlaying = true;
  }

  stopSynth() {
    if (this.chordTimer) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    this.nodes.forEach((n) => {
      try { n.disconnect(); } catch (_) {}
    });
    this.nodes = [];
  }

  async playTrack(musicUrl) {
    this.unlockOnUserGesture();
    const trimmed = (musicUrl || '').trim();
    const ytId = extractYouTubeId(trimmed);

    if (ytId) {
      this.stopAudioElement();
      this.stopSynth();
      this.isPlaying = true;
      return { mode: 'youtube', ytId };
    }

    if (trimmed) {
      this.stopSynth();
      if (this.audioEl.src !== trimmed) {
        this.audioEl.src = trimmed;
      }
      this.audioEl.volume = 0.55;
      try {
        await this.audioEl.play();
        this.isPlaying = true;
        return { mode: 'audio' };
      } catch (err) {
        console.warn('Harici ses dosyası mobilde engellendi, sentetik tınıya geçiliyor:', err);
      }
    }

    this.stopAudioElement();
    this.startSynth();
    return { mode: 'synth' };
  }

  stopAudioElement() {
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch (_) {}
    }
  }

  stopAll() {
    this.stopAudioElement();
    this.stopSynth();
    this.isPlaying = false;
  }
}

export const exhibitionAudio = new ExhibitionAudioEngine();
