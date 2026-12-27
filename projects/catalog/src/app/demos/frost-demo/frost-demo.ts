import { Component, computed, input } from '@angular/core';

import { LenziFrost } from '@lenzi/ui-kit/backgrounds';

import { Values } from '../../registry';

/** The home's frost over a photo: its lower part frosted, the edge sharp or soft, or deep, or even, from the parameters. */
@Component({
  selector: 'app-frost-demo',
  imports: [LenziFrost],
  templateUrl: './frost-demo.html',
  styleUrl: './frost-demo.css',
})
export class FrostDemo {
  readonly values = input<Values>({});
  protected readonly band = computed(() => Number(this.values()['band'] ?? 0));
  /** As the home, deep (the media card's two thirds), or even (blur, grain and tint on one curve, lenzi 2026-12-19). */
  protected readonly curve = computed(() => String(this.values()['curve'] ?? 'home'));
}
