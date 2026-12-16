import { Component, computed, input } from '@angular/core';
import { LenziMarquee } from '@lenzi/ui-kit';

import { Values } from '../../registry';

/** The marquee as a card's title, its line under it: a box as wide as the controls say. */
@Component({
  selector: 'app-marquee-demo',
  imports: [LenziMarquee],
  templateUrl: './marquee-demo.html',
  styleUrl: './marquee-demo.css',
})
export class MarqueeDemo {
  readonly values = input<Values>({});
  protected readonly text = computed(() => String(this.values()['text'] ?? 'Songs for the long drive home'));
  protected readonly width = computed(() => Number(this.values()['width'] ?? 220));
  protected readonly speed = computed(() => Number(this.values()['speed'] ?? 32));
  protected readonly pause = computed(() => Number(this.values()['pause'] ?? 1600));
  protected readonly running = computed(() => this.values()['running'] !== false);
  protected readonly font = computed(() => String(this.values()['font'] ?? 'title'));
}
