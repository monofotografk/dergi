class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ambientGain = null;
    this.masterGain = null;
    this.oscillators = [];
    this.lfo = null;
    this.htmlAudio = null;
    this.youtubeIframe = null;
    this.isPlaying = false;
    this.currentTrack = null;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.6;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.35;
      this.ambientGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    return this.ensureContext();
  }

  unlockOnUserGesture() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.htmlAudio && this.htmlAudio.paused && this.isPlaying) {
      this.htmlAudio.play().catch(() => {});
    }
    return ctx;
  }

  extractYouTubeId(url) {
    if (!url || typeof url !== 'string') return null;
    const match = url.match(
      /(?:youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
    );
    return match ? match[1] : null;
  }

  clearHtmlAudio() {
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        this.htmlAudio.currentTime = 0;
        this.htmlAudio.removeAttribute('src');
        this.htmlAudio.load();
      } catch (_) {}
      this.htmlAudio = null;
    }
  }

  clearYouTube() {
    if (this.youtubeIframe && this.youtubeIframe.parentNode) {
      try {
        this.youtubeIframe.parentNode.removeChild(this.youtubeIframe);
      } catch (_) {}
    }
    this.youtubeIframe = null;
  }

  clearSynth() {
    this.oscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (_) {}
    });
    this.oscillators = [];

    if (this.lfo) {
      try {
        this.lfo.stop();
        this.lfo.disconnect();
      } catch (_) {}
      this.lfo = null;
    }
  }

  startAmbientDrone() {
    const ctx = this.ensureContext();
    if (!ctx || !this.ambientGain) return;

    this.clearSynth();
    this.ambientGain.gain.setValueAtTime(0.35, ctx.currentTime);

    const freqs = [110, 164.81, 220, 277.18];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      noteGain.gain.value = idx === 0 ? 0.35 : 0.16;
      osc.connect(noteGain);
      noteGain.connect(this.ambientGain);
      osc.start();
      this.oscillators.push(osc);
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;
    lfoGain.gain.value = 0.08;
    lfo.connect(lfoGain);
    lfoGain.connect(this.ambientGain.gain);
    lfo.start();
    this.lfo = lfo;
  }

  async playTrack(trackOrIssue) {
    this.unlockOnUserGesture();

    const url =
      typeof trackOrIssue === 'string'
        ? trackOrIssue.trim()
        : (
            trackOrIssue?.meta?.musicUrl ||
            trackOrIssue?.musicUrl ||
            trackOrIssue?.url ||
            trackOrIssue?.src ||
            ''
          ).trim();

    this.currentTrack = trackOrIssue || null;
    this.clearHtmlAudio();
    this.clearYouTube();
    this.clearSynth();

    if (!url) {
      this.startAmbientDrone();
      this.isPlaying = true;
      return { mode: 'ambient', ytId: '' };
    }

    const ytId = this.extractYouTubeId(url);
    if (ytId) {
      this.isPlaying = true;
      this.currentTrack = url;
      return { mode: 'youtube', ytId };
    }

    try {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = 0.85;
      this.htmlAudio = audio;
      this.isPlaying = true;
      this.currentTrack = url;
      await audio.play();
      return { mode: 'audio', ytId: '' };
    } catch (_) {
      this.clearHtmlAudio();
      this.startAmbientDrone();
      this.isPlaying = true;
      return { mode: 'ambient', ytId: '' };
    }
  }

  play(trackOrIssue) {
    return this.playTrack(trackOrIssue);
  }

  setTrack(trackOrIssue) {
    this.currentTrack = trackOrIssue || null;
    if (this.isPlaying) {
      return this.playTrack(trackOrIssue);
    }
    return Promise.resolve({ mode: 'none', ytId: '' });
  }

  async toggleAmbient(trackOrIssue) {
    this.unlockOnUserGesture();
    if (this.isPlaying) {
      this.stopAll();
      return false;
    }
    await this.playTrack(trackOrIssue || this.currentTrack);
    return true;
  }

  playTone(freq = 440, duration = 0.12) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (_) {}
  }

  stopAll() {
    this.clearHtmlAudio();
    this.clearYouTube();
    this.clearSynth();
    this.isPlaying = false;
  }

  stop() {
    this.stopAll();
  }
}

export const audioEngine = new AudioEngine();
export const exhibitionAudio = audioEngine;
export default audioEngine;
