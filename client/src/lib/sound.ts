import { Howl } from 'howler';

type CueName = 'click' | 'clink' | 'pour' | 'sift' | 'chime';

// Minimalist silent-safe Howler + WebAudio micro-sound engine (muted by default per spec)
class SoundEngine {
  private enabled = false;
  private ctx: AudioContext | null = null;
  private howls = new Map<CueName, Howl>();

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  registerHowl(cue: CueName, src: string): void {
    this.howls.set(cue, new Howl({ src: [src], volume: 0.35 }));
  }

  play(cue: CueName): void {
    if (!this.enabled) return;

    const existing = this.howls.get(cue);
    if (existing) {
      existing.play();
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (cue === 'clink') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1680, now);
      osc.frequency.exponentialRampToValueAtTime(2240, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }

    if (cue === 'chime') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.46);
      return;
    }

    if (cue === 'pour' || cue === 'sift') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(cue === 'pour' ? 320 : 620, now);
      osc.frequency.exponentialRampToValueAtTime(cue === 'pour' ? 460 : 410, now + 0.18);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
      return;
    }

    // Subtle tactile click
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export const soundEngine = new SoundEngine();
