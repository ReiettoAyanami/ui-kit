import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';

import { LenziLyricLine, LenziPlayerBar, LenziRepeat } from '@lenzi/ui-kit/media';

import { DemoEvents } from '../../shared/demo-events';
import { Values } from '../../registry';
import { demoCover } from '../media-covers';
import { LYRICS } from '../../pages/player-spacing-page/player-spacing-page';

/** A made-up song's words, synced (the Player H page's), for the lyrics' button and page. */
const DEMO_LYRICS: LenziLyricLine[] = LYRICS.map(([at, text]) => ({ at, text }));

/** The next one's, others: open, the lyrics' page goes from a song's to the next's. */
const NEXT_LYRICS: LenziLyricLine[] = ['A pane of violet', 'The street bends in it', 'Every lamp a little late', 'Hold it to the light', 'And the whole room turns'].map((text, i) => ({ at: 3 + i * 6, text }));

/** The last one has no words. */
const TRACKS = [
  { title: 'Night Drive', by: 'Lowk', duration: 225, lyrics: DEMO_LYRICS },
  { title: 'Glass Over Violet', by: 'Lowk, Spowk', duration: 192, lyrics: NEXT_LYRICS },
  { title: 'Fish Under the Lens', by: 'Spowk', duration: 251, lyrics: null },
];

/** A player bar that plays nothing but counts: play, pause, next, previous and a place chosen move it. */
@Component({
  selector: 'app-player-bar-demo',
  imports: [LenziPlayerBar],
  templateUrl: './player-bar-demo.html',
  styleUrl: './player-bar-demo.css',
})
export class PlayerBarDemo {
  readonly values = input<Values>({});
  private readonly events = inject(DemoEvents);

  private readonly index = signal(0);
  protected readonly playing = signal(true);
  protected readonly position = signal(83);
  protected readonly shuffle = signal(false);
  protected readonly repeat = signal<LenziRepeat>('off');
  protected readonly volume = signal(70);
  protected readonly empty = computed(() => this.values()['nothing'] === true);
  protected readonly item = computed(() => {
    if (this.empty()) return null;
    const track = TRACKS[this.index()]!;
    return { ...track, cover: demoCover(track.title) };
  });
  protected readonly duration = computed(() => TRACKS[this.index()]!.duration);
  protected readonly behind = ['Violet', 'Treno', 'Saudade', 'Night Drive', 'Gym', 'Bezel', 'Film Grain', 'Weekly'].map((title) => demoCover(title));
  protected readonly lyrics = computed(() => (this.empty() ? null : TRACKS[this.index()]!.lyrics));

  constructor() {
    const timer = setInterval(() => {
      if (!this.playing() || this.empty()) return;
      if (this.position() + 1 >= this.duration()) this.move(1);
      else this.position.update((at) => at + 1);
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    effect(() => this.events.log(`volume ${this.volume()}`));
  }

  protected toggle(): void {
    this.playing.update((playing) => !playing);
    this.events.log(this.playing() ? 'play' : 'pause');
  }

  protected move(by: 1 | -1): void {
    this.index.update((index) => (index + by + TRACKS.length) % TRACKS.length);
    this.position.set(0);
    this.events.log(by > 0 ? 'next' : 'previous');
  }

  protected seek(seconds: number): void {
    this.position.set(Math.round(seconds));
  }

  protected opened(): void {
    this.events.log('opened what plays');
  }
}
