class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.reverbSend = null;
    this.loopTimer = null;
    this.arpeggioTimer = null;
    this.htmlAudio = null;
    this.isPlaying = false;
    this.currentTrack = null;
    this.stepIndex = 0;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);

      const warmthFilter = this.ctx.createBiquadFilter();
      warmthFilter.type = 'lowpass';
      warmthFilter.frequency.value = 1450;
      warmthFilter.Q.value = 0.5;
      warmthFilter.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.42;
      this.musicGain.connect(warmthFilter);

      // Yumuşak oda yankısı (gecikmeli eko)
      const delay = this.ctx.createDelay(1.0);
      delay.delayTime.value = 0.28;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.24;
      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 950;

      delay.connect(echoFilter);
      echoFilter.connect(feedback);
      feedback.connect(delay);
      echoFilter.connect(this.musicGain);

      this.reverbSend = delay;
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

  clearClassicalLoop() {
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.arpeggioTimer) {
      clearInterval(this.arpeggioTimer);
      this.arpeggioTimer = null;
    }
  }

  playSoftNote(freq, duration = 2.6, peakVolume = 0.14, type = 'triangle', attack = 0.18) {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const noteGain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);
    overtoneGain.gain.setValueAtTime(0.08, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peakVolume, now + attack);
    noteGain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

    osc.connect(noteGain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(noteGain);

    noteGain.connect(this.musicGain);
    if (this.reverbSend) {
      noteGain.connect(this.reverbSend);
    }

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration + 0.05);
    overtone.stop(now + duration + 0.05);
  }

  startClassicalScore() {
    this.ensureContext();
    this.clearClassicalLoop();

    // Sakin, hüzünlü ve zarif klasik akor ilerleyişi (La minör / Fa majör / Do majör / Mi minör)
    const progression = [
      { bass: 110.0, notes: [220.0, 261.63, 329.63, 392.0] }, // Am7
      { bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63] }, // Fmaj7
      { bass: 130.81, notes: [196.0, 261.63, 329.63, 392.0] }, // C
      { bass: 164.81, notes: [196.0, 246.94, 293.66, 392.0] }, // Em7
    ];

    let barIndex = 0;
    let arpStep = 0;

    const triggerBar = () => {
      if (!this.isPlaying) return;
      const bar = progression[barIndex % progression.length];
      // Yumuşak bas / yaylı eşlik
      this.playSoftNote(bar.bass, 4.4, 0.13, 'sine', 0.45);
      this.playSoftNote(bar.notes[0], 4.2, 0.08, 'triangle', 0.4);
      this.playSoftNote(bar.notes[2], 4.2, 0.07, 'triangle', 0.45);
      barIndex += 1;
    };

    const triggerArpeggio = () => {
      if (!this.isPlaying) return;
      const bar = progression[(barIndex - 1 + progression.length) % progression.length];
      const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
      const noteIdx = pattern[arpStep % pattern.length];
      const freq = bar.notes[noteIdx] * (arpStep % 4 === 3 ? 1.5 : 1);
      this.playSoftNote(freq, 1.85, 0.095, 'triangle', 0.04);
      arpStep += 1;
    };

    triggerBar();
    triggerArpeggio();

    this.loopTimer = setInterval(triggerBar, 4400);
    this.arpeggioTimer = setInterval(triggerArpeggio, 1100);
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
    this.clearClassicalLoop();

    if (!url) {
      this.isPlaying = true;
      this.startClassicalScore();
      return { mode: 'classical', ytId: '' };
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
      this.isPlaying = true;
      this.startClassicalScore();
      return { mode: 'classical', ytId: '' };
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
    this.playSoftNote(freq, duration, 0.08, 'sine', 0.01);
  }

  stopAll() {
    this.clearHtmlAudio();
    this.clearClassicalLoop();
    this.isPlaying = false;
  }

  stop() {
    this.stopAll();
  }
}

export const audioEngine = new AudioEngine();
export const exhibitionAudio = audioEngine;
export default audioEngine;
