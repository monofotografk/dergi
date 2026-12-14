class ExhibitionAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.lowpass = null;
    this.activeNodes = [];
    this.activeSources = [];
    this.chordTimer = null;
    this.pulseTimer = null;
    this.audioEl = null;
    this.ytContainer = null;
    this.isPlaying = false;
    this.mode = 'none';
    this.onStateChange = null;
  }

  setStateListener(cb) {
    this.onStateChange = typeof cb === 'function' ? cb : null;
  }

  emitState() {
    if (typeof this.onStateChange === 'function') {
      this.onStateChange({
        isPlaying: Boolean(this.isPlaying),
        mode: this.mode || 'none',
      });
    }
  }

  extractYouTubeId(urlStr) {
    if (!urlStr) return '';
    const trimmed = String(urlStr).trim();
    const patterns = [
      /(?:youtube\.com\/watch\?.*v=)([A-Za-z0-9_-]{11})/,
      /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
      /(?:youtube\.com\/live\/)([A-Za-z0-9_-]{11})/,
      /(?:music\.youtube\.com\/watch\?.*v=)([A-Za-z0-9_-]{11})/,
      /^([A-Za-z0-9_-]{11})$/,
    ];
    for (let i = 0; i < patterns.length; i += 1) {
      const match = trimmed.match(patterns[i]);
      if (match && match[1]) return match[1];
    }
    return '';
  }

  async ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch (_) {}
    }
    return this.ctx;
  }

  async unlockOnUserGesture() {
    try {
      const ctx = await this.ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch (_) {}
  }

  clearYouTubeHost() {
    if (this.ytContainer) {
      this.ytContainer.innerHTML = '';
      this.ytContainer.classList.add('hidden');
    }
  }

  mountYouTube(videoId, hostElement) {
    this.ytContainer = hostElement || null;
    this.clearYouTubeHost();
    if (!videoId || !this.ytContainer) return false;

    const safeId = encodeURIComponent(videoId);
    const embedSrc = `https://www.youtube.com/embed/${safeId}?autoplay=1&loop=1&playlist=${safeId}&rel=0&playsinline=1`;

    this.ytContainer.innerHTML = `
      <div class="flex items-center justify-between px-2 py-1 bg-neutral-900 border-b border-white/15 font-mono text-[10px] text-white/80">
        <span>SERGİ MÜZİĞİ // ${videoId}</span>
        <button type="button" data-close-yt="1" class="text-white/60 hover:text-white px-1">✕</button>
      </div>
      <iframe
        class="w-full h-[calc(100%-24px)]"
        src="${embedSrc}"
        title="Sergi Müziği Oynatıcı"
        frameborder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen
      ></iframe>
    `;
    this.ytContainer.classList.remove('hidden');

    const closeBtn = this.ytContainer.querySelector('[data-close-yt]');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.stop();
      });
    }

    this.isPlaying = true;
    this.mode = 'yt';
    this.emitState();
    return true;
  }

  stopTimers() {
    if (this.chordTimer) {
      clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    if (this.pulseTimer) {
      clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
  }

  registerSource(sourceNode) {
    if (!sourceNode) return;
    this.activeSources.push(sourceNode);
    sourceNode.onended = () => {
      this.activeSources = this.activeSources.filter((item) => item !== sourceNode);
    };
  }

  async startSynth() {
    this.stopTimers();
    const ctx = await this.ensureContext();
    if (!ctx) return false;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 1.0);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(650, ctx.currentTime);
    lowpass.Q.setValueAtTime(0.7, ctx.currentTime);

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
    const playChordPad = () => {
      if (!this.ctx || this.ctx.state === 'closed' || !this.isPlaying || this.mode !== 'synth') {
        return;
      }
      const now = this.ctx.currentTime;
      const chord = chords[step % chords.length];
      const bassFreq = bassNotes[step % bassNotes.length];

      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = 'sine';
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(0.2, now + 0.35);
      bassGain.gain.exponentialRampToValueAtTime(0.0008, now + 4.2);
      bassOsc.connect(bassGain);
      bassGain.connect(lowpass);
      this.registerSource(bassOsc);
      bassOsc.start(now);
      bassOsc.stop(now + 4.3);

      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const voiceGain = this.ctx.createGain();
        const overtoneGain = this.ctx.createGain();

        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((idx - 2) * 3.5, now);

        overtone.type = 'sine';
        overtone.frequency.setValueAtTime(freq * 2, now);
        overtoneGain.gain.setValueAtTime(0.02, now);

        const peak = 0.08 / (1 + idx * 0.12);
        voiceGain.gain.setValueAtTime(0.0001, now);
        voiceGain.gain.linearRampToValueAtTime(peak, now + 0.25 + idx * 0.04);
        voiceGain.gain.exponentialRampToValueAtTime(0.0006, now + 4.1);

        osc.connect(voiceGain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(voiceGain);
        voiceGain.connect(lowpass);

        this.registerSource(osc);
        this.registerSource(overtone);
        osc.start(now);
        overtone.start(now);
        osc.stop(now + 4.2);
        overtone.stop(now + 4.2);
      });

      step += 1;
    };

    let beat = 0;
    const playStreetPulse = () => {
      if (!this.ctx || this.ctx.state === 'closed' || !this.isPlaying || this.mode !== 'synth') {
        return;
      }
      const now = this.ctx.currentTime;
      if (beat % 2 === 0) {
        const kickOsc = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(92, now);
        kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        kickGain.gain.setValueAtTime(0.0001, now);
        kickGain.gain.linearRampToValueAtTime(0.15, now + 0.015);
        kickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
        kickOsc.connect(kickGain);
        kickGain.connect(masterGain);
        this.registerSource(kickOsc);
        kickOsc.start(now);
        kickOsc.stop(now + 0.24);
      } else {
        const tapOsc = this.ctx.createOscillator();
        const tapGain = this.ctx.createGain();
        tapOsc.type = 'triangle';
        tapOsc.frequency.setValueAtTime(340, now);
        tapOsc.frequency.exponentialRampToValueAtTime(140, now + 0.05);
        tapGain.gain.setValueAtTime(0.0001, now);
        tapGain.gain.linearRampToValueAtTime(0.03, now + 0.008);
        tapGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.07);
        tapOsc.connect(tapGain);
        tapGain.connect(lowpass);
        this.registerSource(tapOsc);
        tapOsc.start(now);
        tapOsc.stop(now + 0.08);
      }
      beat += 1;
    };

    this.masterGain = masterGain;
    this.lowpass = lowpass;
    this.activeNodes = [masterGain, lowpass];
    this.isPlaying = true;
    this.mode = 'synth';

    playChordPad();
    playStreetPulse();
    this.chordTimer = setInterval(playChordPad, 4200);
    this.pulseTimer = setInterval(playStreetPulse, 1050);
    this.emitState();
    return true;
  }

  async play(musicUrl = '', ytHostElement = null) {
    await this.unlockOnUserGesture();

    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch (_) {}
    }
    this.clearYouTubeHost();
    this.stopTimers();

    const trimmedUrl = String(musicUrl || '').trim();
    const ytId = this.extractYouTubeId(trimmedUrl);

    if (ytId) {
      return this.mountYouTube(ytId, ytHostElement);
    }

    if (trimmedUrl) {
      try {
        if (!this.audioEl) {
          this.audioEl = new Audio();
          this.audioEl.loop = true;
          this.audioEl.preload = 'auto';
          this.audioEl.playsInline = true;
        }
        if (this.audioEl.src !== trimmedUrl) {
          this.audioEl.src = trimmedUrl;
        }
        this.audioEl.volume = 0.45;
        await this.audioEl.play();
        this.isPlaying = true;
        this.mode = 'audio';
        this.emitState();
        return true;
      } catch (_) {}
    }

    return this.startSynth();
  }

  stop() {
    this.stopTimers();
    this.clearYouTubeHost();

    if (this.audioEl) {
      try {
        this.audioEl.pause();
      } catch (_) {}
    }

    if (this.activeSources.length) {
      this.activeSources.forEach((src) => {
        try {
          if (src && typeof src.stop === 'function') src.stop();
        } catch (_) {}
        try {
          if (src && typeof src.disconnect === 'function') src.disconnect();
        } catch (_) {}
      });
      this.activeSources = [];
    }

    if (this.activeNodes.length) {
      this.activeNodes.forEach((node) => {
        try {
          if (node && typeof node.disconnect === 'function') node.disconnect();
        } catch (_) {}
      });
      this.activeNodes = [];
    }

    if (this.ctx && this.ctx.state !== 'closed') {
      try {
        this.ctx.close();
      } catch (_) {}
    }
    this.ctx = null;
    this.masterGain = null;
    this.lowpass = null;
    this.isPlaying = false;
    this.mode = 'none';
    this.emitState();
  }

  stopAll() {
    this.stop();
  }

  async toggle(musicUrl = '', ytHostElement = null) {
    if (this.isPlaying) {
      this.stop();
      return false;
    }
    return this.play(musicUrl, ytHostElement);
  }
}

export const exhibitionAudio = new ExhibitionAudioEngine();
