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

  playCapstanSpin() {
    this.playTone(180, 0.09, 'triangle', 0.1, 0);
    this.playTone(240, 0.09, 'triangle', 0.09, 0.05);
    this.playTone(320, 0.12, 'sine', 0.07, 0.11);
  }

  playPlant() {
    this.playTone(440, 0.12, 'sine', 0.06, 0);
    this.playTone(587.33, 0.16, 'sine', 0.06, 0.05);
  }

  playHarvest() {
    this.playTone(523.25, 0.18, 'sine', 0.07, 0);
    this.playTone(659.25, 0.2, 'sine', 0.07, 0.06);
    this.playTone(783.99, 0.28, 'triangle', 0.08, 0.12);
    this.playTone(1046.5, 0.35, 'sine', 0.06, 0.18);
  }

  playPrism() {
    this.playTone(880, 0.18, 'sine', 0.05, 0);
    this.playTone(1174.66, 0.22, 'sine', 0.04, 0.04);
  }

  playBrassPlace() {
    this.playTone(290, 0.08, 'square', 0.04, 0);
    this.playTone(410, 0.12, 'triangle', 0.07, 0.04);
  }

  playCycleBell() {
    this.playTone(392, 0.28, 'sine', 0.07, 0);
    this.playTone(587.33, 0.36, 'sine', 0.06, 0.09);
  }

  playError() {
    this.playTone(160, 0.14, 'sawtooth', 0.04, 0);
  }

  playBargePush() {
    this.playTone(110, 0.14, 'triangle', 0.11, 0);
    this.playTone(85, 0.18, 'sine', 0.1, 0.05);
  }

  playBargeMoor() {
    this.playTone(330, 0.16, 'triangle', 0.08, 0);
    this.playTone(440, 0.2, 'sine', 0.08, 0.07);
    this.playTone(659.25, 0.28, 'sine', 0.08, 0.14);
  }

  playRatchet() {
    // Crisp metallic ratchet pawl clicks + low winch tension
    this.playTone(520, 0.04, 'square', 0.05, 0);
    this.playTone(680, 0.04, 'square', 0.05, 0.055);
    this.playTone(840, 0.05, 'triangle', 0.06, 0.11);
    this.playTone(130, 0.16, 'triangle', 0.09, 0.03);
  }

  playSentryAlert() {
    this.playTone(740, 0.1, 'sawtooth', 0.05, 0);
    this.playTone(580, 0.14, 'sawtooth', 0.05, 0.11);
  }
}

export const audio = new ConservatoryAudio();
