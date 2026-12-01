// Sensory Integration Engine: Web Audio API procedural sound synthesis + Web Vibration API haptics
class SensoryEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastFrictionAt = 0;
  private lastCollisionAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public vibrate(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported platforms
      }
    }
  }

  // Light UI Click: crisp mechanical key switch + 15ms vibration
  public playButtonClick(): void {
    this.vibrate(15);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.032);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.038);
  }

  // Roulette Coverflow Detent Tick: soft 120Hz 15ms decay blip + 8ms micro-vibe
  public playRouletteTick(): void {
    this.vibrate(8);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.015);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.018);
  }

  // Industrial Breaker Toggle: double-click vibration [20, 30, 20] + two-stage mechanical clack
  public playBreakerClack(): void {
    this.vibrate([20, 30, 20]);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const triggerStage = (delay: number, freq: number) => {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.045);

      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.055);
    };

    triggerStage(0, 520);
    triggerStage(0.045, 760);
  }

  // Velocity & Mass mapped dynamic collision acoustics + heavy rumble haptics
  public playCollision(velocity = 4, mass = 5): void {
    const nowMs = performance.now();
    if (nowMs - this.lastCollisionAt < 95) return;
    this.lastCollisionAt = nowMs;

    this.vibrate([30, 50, 30]);
    const ctx = this.ensureContext();
    if (!ctx) return;

    const clampedMass = Math.max(0.5, Math.min(50, mass));
    const clampedVel = Math.max(0.4, Math.min(30, velocity));

    // Massive slow object -> bass thud (~70-120 Hz); small fast object -> sharp clack (~600-1100 Hz)
    const baseFreq = Math.max(65, Math.min(1150, 420 / Math.sqrt(clampedMass) + clampedVel * 22));
    const volume = Math.max(
      0.04,
      Math.min(0.22, (clampedVel / 22) * (0.6 + Math.log10(clampedMass) * 0.25)),
    );

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = clampedMass > 10 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseFreq * 0.35), now + 0.14);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  // Friction / Spring Dragging pulse
  public pulseFrictionDrag(): void {
    const now = performance.now();
    if (now - this.lastFrictionAt < 70) return;
    this.lastFrictionAt = now;
    this.vibrate(5);
  }
}

export const sensoryEngine = new SensoryEngine();
