import { Component, DestroyRef, afterNextRender, computed, inject, input, signal } from '@angular/core';

import { LenziCardEdge, LenziMediaCard } from '@lenzi/ui-kit/media';

import { Values } from '../../registry';
import { DEMO_TRACK, DemoAudio } from '../demo-audio';

const CARDS = [
  { id: 'al-violet', title: 'Violet', by: 'Album, Lowk', cover: 'demo/covers/p40.jpg' },
  { id: 'pl-treno', title: 'Treno', by: 'Playlist, lenzi', cover: '' },
  { id: 'al-saudade', title: 'Saudade', by: 'Album, Nadia Vela', cover: 'demo/covers/p42.jpg' },
  { id: 'ar-lowk', title: 'Lowk', by: 'Artist', cover: 'demo/covers/p64.jpg' },
];

/** Four cards that really play the catalog's test track (DemoAudio): Play on one plays it, the line keeps where each was left. */
@Component({
  selector: 'app-media-card-demo',
  imports: [LenziMediaCard],
  templateUrl: './media-card-demo.html',
  styleUrl: './media-card-demo.css',
})
export class MediaCardDemo {
  readonly values = input<Values>({});
  protected readonly audio = inject(DemoAudio);
  protected readonly cards = CARDS;
  protected readonly edge = computed(() => (this.values()['edge'] ?? 'soft') as LenziCardEdge);
  protected readonly current = signal<string | null>(null);
  private readonly left = signal<Record<string, number>>({});

  constructor() {
    afterNextRender(() => this.audio.prepare(DEMO_TRACK));
    inject(DestroyRef).onDestroy(() => this.audio.stop());
  }

  protected isPlaying(id: string): boolean {
    return this.current() === id && this.audio.playing();
  }

  protected progress(id: string): number {
    const duration = this.audio.duration();
    if (!duration) return 0;
    return Math.min(1, (this.current() === id ? this.audio.position() : (this.left()[id] ?? 0)) / duration);
  }

  protected play(id: string): void {
    const current = this.current();
    if (current === id) return this.audio.toggle();
    if (current) this.left.update((left) => ({ ...left, [current]: this.audio.position() }));
    this.current.set(id);
    void this.audio.play(DEMO_TRACK, this.left()[id] ?? 0);
  }
}
