import { Component, computed, inject, input, signal } from '@angular/core';

import { LenziTrack, LenziTrackList } from '@lenzi/ui-kit/media';

import { DemoEvents } from '../../shared/demo-events';
import { Values } from '../../registry';
import { demoCover } from '../media-covers';

const TRACKS: LenziTrack[] = [
  ['Night Drive', 'Lowk', 'Violet', 225],
  ['Glass Over Violet', 'Lowk, Spowk', 'Violet', 192],
  ['Fish Under the Lens', 'Spowk', 'Tide', 251],
  ['Grain', 'The Blobs', 'Grainy Gradients', 174],
  ['Squircle', 'Lowk', 'Corners', 203],
  ['Bezel', 'Spowk, The Blobs', 'Tide', 238],
].map(([title, by, album, duration], i) => ({ id: String(i), title, by, album, duration, cover: demoCover(String(title)) }) as LenziTrack);

/** Six tracks: a tap plays one (it becomes the current one, playing; a second tap pauses it). */
@Component({
  selector: 'app-track-list-demo',
  imports: [LenziTrackList],
  templateUrl: './track-list-demo.html',
  styleUrl: './track-list-demo.css',
})
export class TrackListDemo {
  readonly values = input<Values>({});
  private readonly events = inject(DemoEvents);

  protected readonly tracks = TRACKS;
  protected readonly current = signal<string | null>('1');
  protected readonly playing = signal(true);
  protected readonly album = computed(() => this.values()['album'] !== false);
  protected readonly covers = computed(() => this.values()['covers'] !== false);

  protected played(track: LenziTrack, index: number): void {
    if (this.current() === track.id) this.playing.update((playing) => !playing);
    else {
      this.current.set(track.id);
      this.playing.set(true);
    }
    this.events.log(`played ${index + 1}: ${track.title}`);
  }
}
