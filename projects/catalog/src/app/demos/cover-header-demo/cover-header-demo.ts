import { Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { LenziCoverHeader } from '@lenzi/ui-kit/media';

import { DemoEvents } from '../../shared/demo-events';
import { Values } from '../../registry';
import { demoCover } from '../media-covers';

/** An album's header, or an artist's (round), with Play and Shuffle. */
@Component({
  selector: 'app-cover-header-demo',
  imports: [LenziCoverHeader, MatButtonModule, MatIconModule],
  templateUrl: './cover-header-demo.html',
  styleUrl: './cover-header-demo.css',
})
export class CoverHeaderDemo {
  readonly values = input<Values>({});
  private readonly events = inject(DemoEvents);

  protected readonly artist = computed(() => this.values()['shape'] === 'round');
  protected readonly title = computed(() => (this.artist() ? 'Lowk' : 'Violet'));
  protected readonly kind = computed(() => (this.artist() ? 'Artist' : 'Album'));
  protected readonly lines = computed(() => (this.artist() ? ['1,204,551 monthly listeners'] : ['Lowk', '2026', '12 tracks, 41 min']));
  protected readonly cover = computed(() => demoCover(this.title()));

  protected press(what: string): void {
    this.events.log(what);
  }
}
