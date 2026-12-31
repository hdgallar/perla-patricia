// Lush modern Nintendo Switch-inspired Web Audio synthesizer for Perla Patricia
(function () {
  const S64 = (window.Salchicha64 = window.Salchicha64 || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicTimer = null;
      this.musicStep = 0;
      this.stageTheme = 0;
      this.isPlayingMusic = false;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    // Soft filtered voice for warm Switch-style synth polish
    tone(freqStart, freqEnd, duration, type, volume, delay = 0, cutoff = 2800) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(Math.max(40, freqStart), t);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
      }

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(volume || 0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.03);
    }

    jump() {
      this.tone(280, 620, 0.16, 'sine', 0.17, 0, 2400);
      this.tone(420, 780, 0.12, 'triangle', 0.08, 0.015, 2200);
    }

    doubleJump() {
      // Sparkly happy flip + cute little yip!
      this.tone(540, 920, 0.09, 'triangle', 0.12, 0, 3200);
      this.tone(720, 1280, 0.16, 'sine', 0.15, 0.03, 3600);
      this.tone(1080, 1440, 0.12, 'sine', 0.07, 0.06, 4000);
    }

    dash() {
      this.tone(460, 220, 0.16, 'triangle', 0.11, 0, 1800);
      this.tone(740, 1180, 0.14, 'sine', 0.10, 0.02, 3400);
    }

    dashReady() {
      this.tone(880, 1174, 0.11, 'sine', 0.06, 0, 3500);
    }

    bounce() {
      this.tone(220, 840, 0.25, 'sine', 0.20, 0, 2600);
      this.tone(440, 1080, 0.20, 'triangle', 0.11, 0.04, 3000);
    }

    bone(combo = 0) {
      const pitch = Math.min(1.65, 1 + combo * 0.065);
      // Warm sparkling Switch coin/star chime!
      this.tone(880 * pitch, 880 * pitch, 0.12, 'sine', 0.11, 0, 4200);
      this.tone(1318.5 * pitch, 1568 * pitch, 0.22, 'sine', 0.14, 0.055, 4500);
      this.tone(1760 * pitch, 1760 * pitch, 0.18, 'triangle', 0.05, 0.09, 4800);
    }

    checkpoint() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((n, i) => {
        this.tone(n, n, 0.24, 'sine', 0.12, i * 0.065, 3800);
        this.tone(n * 0.5, n * 0.5, 0.20, 'triangle', 0.04, i * 0.065, 1800);
      });
    }

    bonk() {
      this.tone(230, 85, 0.20, 'triangle', 0.19, 0, 1400);
      this.tone(150, 62, 0.24, 'sawtooth', 0.08, 0.02, 900);
    }

    fall() {
      this.tone(520, 130, 0.44, 'sine', 0.16, 0, 1800);
      this.tone(360, 95, 0.40, 'triangle', 0.10, 0.06, 1400);
    }

    win() {
      this.stopMusic();
      const melody = [
        [523.25, 0.14], [659.25, 0.14], [783.99, 0.14],
        [1046.5, 0.28], [880.0, 0.14], [1046.5, 0.48]
      ];
      let delay = 0;
      melody.forEach(([freq, dur]) => {
        this.tone(freq, freq, dur, 'sine', 0.16, delay, 3800);
        this.tone(freq * 1.5, freq * 1.5, dur * 0.85, 'triangle', 0.05, delay + 0.02, 3200);
        this.tone(freq * 0.5, freq * 0.5, dur, 'triangle', 0.07, delay, 1400);
        delay += dur * 0.90;
      });
    }

    startMusic(stageIndex = 0) {
      this.stageTheme = stageIndex;
      if (this.musicTimer) clearInterval(this.musicTimer);
      this.musicStep = 0;
      this.isPlayingMusic = true;

      // Joyful warm Switch-style marimba/bell progression
      const themes = [
        {
          tempo: 175,
          lead: [523, 0, 659, 784, 0, 659, 587, 0, 659, 0, 784, 1046, 0, 880, 784, 0],
          chord: [262, 0, 0, 0, 330, 0, 0, 0, 294, 0, 0, 0, 392, 0, 0, 0],
          bass: [131, 0, 196, 0, 131, 0, 196, 0, 147, 0, 196, 0, 131, 0, 165, 0]
        },
        {
          tempo: 162,
          lead: [440, 0, 523, 587, 0, 659, 587, 523, 440, 0, 392, 440, 523, 0, 494, 0],
          chord: [220, 0, 0, 0, 262, 0, 0, 0, 247, 0, 0, 0, 196, 0, 0, 0],
          bass: [110, 0, 165, 0, 131, 0, 175, 0, 110, 0, 147, 0, 165, 0, 131, 0]
        },
        {
          tempo: 192,
          lead: [587, 0, 740, 880, 0, 988, 880, 740, 659, 0, 740, 880, 0, 1174, 880, 0],
          chord: [294, 0, 0, 0, 370, 0, 0, 0, 330, 0, 0, 0, 440, 0, 0, 0],
          bass: [147, 0, 220, 0, 165, 0, 220, 0, 147, 0, 196, 0, 185, 0, 147, 0]
        }
      ];

      const t = themes[stageIndex % themes.length];
      this.musicTimer = setInterval(() => {
        if (!this.isPlayingMusic || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const idx = this.musicStep % t.lead.length;
        const ln = t.lead[idx];
        const cn = t.chord[idx];
        const bn = t.bass[idx];
        if (ln > 0) this.tone(ln, ln, 0.22, 'sine', 0.042, 0, 3200);
        if (cn > 0) this.tone(cn, cn, 0.42, 'triangle', 0.022, 0, 1600);
        if (bn > 0) this.tone(bn, bn, 0.22, 'triangle', 0.028, 0, 900);
        this.musicStep++;
      }, t.tempo);
    }

    stopMusic() {
      this.isPlayingMusic = false;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  S64.audio = new SoundEngine();
})();
