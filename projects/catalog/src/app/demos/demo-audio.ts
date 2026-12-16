import { DestroyRef, Injectable, inject, signal } from '@angular/core';

/** The catalog's test track (Spowk's own, `spotify-client/public/demo/spowk-demo.wav`, copied here). */
export const DEMO_TRACK = 'demo/spowk-demo.wav';

/** How many numbers a track's loudness along it is made of (the bars take what they need). */
const PEAK_COUNT = 400;

/** A track's loudness along it, from its samples: the loudest of each part, the loudest part 1. */
export function peaksOf(samples: Float32Array, count = PEAK_COUNT): number[] {
  if (!samples.length) return [];
  const size = Math.max(1, Math.floor(samples.length / count));
  const peaks: number[] = [];
  for (let i = 0; i < count; i++) {
    let most = 0;
    const end = Math.min(samples.length, (i + 1) * size);
    for (let j = i * size; j < end; j++) most = Math.max(most, Math.abs(samples[j]!));
    peaks.push(most);
  }
  const top = Math.max(...peaks) || 1;
  return peaks.map((peak) => peak / top);
}

/** How loud a moment of sound is, 0 to 1, from its samples: their RMS, as the ear hears it. */
export function levelOf(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return Math.min(1, Math.sqrt(Math.sqrt(sum / samples.length)) * 1.5);
}

/**
 * Real sound for the media mockups (lenzi, 2026-12-15: "play/pausa che fa davvero partire un audio di prova e muove
 * l'onda col suono"): a file played by the browser through Web Audio, its loudness along it decoded once (`peaks`) and
 * how loud it is now measured at every frame (`level`), as Spowk's LocalAudio (`player/local-audio.ts`) does for its
 * test. The catalog's own, as a player is an app's: the kit's media pieces only show what it says.
 */
@Injectable({ providedIn: 'root' })
export class DemoAudio {
  readonly playing = signal(false);
  readonly position = signal(0);
  readonly duration = signal(0);
  readonly level = signal(0);
  readonly peaks = signal<number[]>([]);

  private audio: HTMLAudioElement | null = null;
  private src: string | null = null;
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private frame: number | null = null;
  private readonly samples = new Float32Array(1024);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /** Loads a file without playing it, for its peaks and its length before the first Play. */
  prepare(src: string): void {
    if (typeof AudioContext === 'undefined') return;
    if (this.src !== src || !this.audio) this.load(src);
  }

  /** Plays a file from a second (loads it the first time); called from a click (the browser's rule). */
  async play(src: string, from = 0): Promise<void> {
    if (typeof AudioContext === 'undefined') return;
    if (this.src !== src || !this.audio) this.load(src);
    const audio = this.audio!;
    if (Number.isFinite(from)) audio.currentTime = Math.max(0, from);
    this.position.set(audio.currentTime);
    await this.context!.resume();
    await audio.play();
  }

  pause(): void {
    this.audio?.pause();
  }

  toggle(): void {
    if (!this.audio) return;
    if (this.audio.paused) void this.play(this.src!, this.audio.currentTime);
    else this.audio.pause();
  }

  seek(seconds: number): void {
    if (!this.audio) return;
    this.audio.currentTime = Math.max(0, Math.min(this.duration() || seconds, seconds));
    this.position.set(this.audio.currentTime);
  }

  stop(): void {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.audio?.pause();
    this.audio = null;
    this.src = null;
    this.analyser?.disconnect();
    this.analyser = null;
    void this.context?.close();
    this.context = null;
    this.playing.set(false);
    this.level.set(0);
  }

  private load(src: string): void {
    this.stop();
    this.context = new AudioContext();
    const audio = new Audio(src);
    this.audio = audio;
    this.src = src;
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = this.samples.length * 2;
    this.context.createMediaElementSource(audio).connect(this.analyser);
    this.analyser.connect(this.context.destination);
    audio.addEventListener('loadedmetadata', () => this.duration.set(audio.duration));
    audio.addEventListener('timeupdate', () => this.position.set(audio.currentTime));
    audio.addEventListener('play', () => {
      this.playing.set(true);
      this.listen();
    });
    audio.addEventListener('pause', () => this.playing.set(false));
    audio.addEventListener('ended', () => this.playing.set(false));
    // its loudness along it: the whole file decoded once
    const context = this.context;
    void fetch(src)
      .then((response) => response.arrayBuffer())
      .then((data) => context.decodeAudioData(data))
      .then((buffer) => this.audio === audio && this.peaks.set(peaksOf(buffer.getChannelData(0))))
      .catch(() => this.peaks.set([]));
  }

  /** How loud it is now, at every frame while it plays (and where it is, smoother than timeupdate). */
  private listen(): void {
    if (this.frame !== null) return;
    const step = () => {
      this.frame = null;
      if (!this.analyser || !this.audio || !this.playing()) {
        this.level.set(0);
        return;
      }
      this.analyser.getFloatTimeDomainData(this.samples);
      this.level.set(levelOf(this.samples));
      this.position.set(this.audio.currentTime);
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
}
