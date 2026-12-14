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
      this.masterGain.gain.value = 0.25;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.14;
      this.ambientGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this.ensureContext();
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

    const freqs = [110, 164.81, 220];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      noteGain.gain.value = idx === 0 ? 0.35 : 0.14;
      osc.connect(noteGain);
      noteGain.connect(this.ambientGain);
      osc.start();
      this.oscillators.push(osc);
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 0.05;
    lfo.connect(lfoGain);
    lfoGain.connect(this.ambientGain.gain);
    lfo.start();
    this.lfo = lfo;
  }

  playUrlOrSource(source) {
    if (!source) return false;

    const url =
      typeof source === 'string'
        ? source
        : source.musicUrl || source.url || source.src || '';

    if (!url) return false;

    this.clearHtmlAudio();
    this.clearYouTube();
    this.clearSynth();

    const ytId = this.extractYouTubeId(url);
    if (ytId && typeof document !== 'undefined') {
      const iframe = document.createElement('iframe');
      iframe.setAttribute('aria-hidden', 'true');
      iframe.style.position = 'fixed';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      iframe.style.opacity = '0';
      iframe.style.pointerEvents = 'none';
      iframe.style.bottom = '0';
      iframe.style.right = '0';
      iframe.allow = 'autoplay; encrypted-media';
      iframe.src = `https://www.youtube.com/embed/${ytId}?autoplay=1&loop=1&playlist=${ytId}&controls=0`;
      document.body.appendChild(iframe);
      this.youtubeIframe = iframe;
      this.isPlaying = true;
      this.currentTrack = url;
      return true;
    }

    try {
      const audio = new Audio(url);
      audio.loop = true;
      audio.volume = 0.65;
      this.htmlAudio = audio;
      this.isPlaying = true;
      this.currentTrack = url;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          this.startAmbientDrone();
        });
      }
      return true;
    } catch (_) {
      this.startAmbientDrone();
      return true;
    }
  }

  // İzle / sinema akışı ve dış çağrılar için ana giriş noktası
  playTrack(trackOrIssue) {
    this.unlock();

    const candidate =
      typeof trackOrIssue === 'string'
        ? trackOrIssue
        : trackOrIssue?.meta?.musicUrl ||
          trackOrIssue?.musicUrl ||
          trackOrIssue?.url ||
          trackOrIssue?.src ||
          '';

    this.currentTrack = trackOrIssue || null;

    if (candidate) {
      return this.playUrlOrSource(candidate);
    }

    this.clearHtmlAudio();
    this.clearYouTube();
    this.startAmbientDrone();
    this.isPlaying = true;
    return true;
  }

  play(trackOrIssue) {
    return this.playTrack(trackOrIssue);
  }

  setTrack(trackOrIssue) {
    this.currentTrack = trackOrIssue || null;
    if (this.isPlaying) {
      return this.playTrack(trackOrIssue);
    }
    return true;
  }

  toggleAmbient(trackOrIssue) {
    this.unlock();
    if (this.isPlaying) {
      this.stopAll();
      return false;
    }
    this.playTrack(trackOrIssue || this.currentTrack);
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
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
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
export default audioEngine;
