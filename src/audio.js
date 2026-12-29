(() => {
const HC = (globalThis.HC = globalThis.HC || {});

class ConservatoryAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(freq, duration = 0.14, type = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playConnect() {
    this.playTone(360, 0.08, 'triangle', 0.07, 0);
    this.playTone(540, 0.12, 'sine', 0.07, 0.05);
  }

  playDisconnect() {
    this.playTone(420, 0.07, 'sine', 0.05, 0);
    this.playTone(280, 0.1, 'sine', 0.05, 0.04);
  }

  playRatchet() {
    this.playTone(520, 0.04, 'square', 0.05, 0);
    this.playTone(680, 0.04, 'square', 0.05, 0.055);
    this.playTone(840, 0.05, 'triangle', 0.06, 0.11);
    this.playTone(130, 0.16, 'triangle', 0.09, 0.03);
  }

  playBargeMoor() {
    this.playTone(330, 0.16, 'triangle', 0.08, 0);
    this.playTone(440, 0.2, 'sine', 0.08, 0.07);
    this.playTone(659.25, 0.28, 'sine', 0.08, 0.14);
  }

  playSentryAlert() {
    this.playTone(740, 0.1, 'sawtooth', 0.05, 0);
    this.playTone(580, 0.14, 'sawtooth', 0.05, 0.11);
  }

  playVictory() {
    this.playTone(523.25, 0.18, 'sine', 0.07, 0);
    this.playTone(659.25, 0.2, 'sine', 0.07, 0.08);
    this.playTone(783.99, 0.24, 'triangle', 0.08, 0.16);
    this.playTone(1046.5, 0.36, 'sine', 0.07, 0.24);
  }

  playFail() {
    this.playTone(240, 0.18, 'sawtooth', 0.06, 0);
    this.playTone(170, 0.28, 'sawtooth', 0.06, 0.15);
  }

  playError() {
    this.playTone(160, 0.14, 'sawtooth', 0.04, 0);
  }
}

HC.audio = new ConservatoryAudio();
})();
