import { Component, computed, input, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';

import { LenziBlobBackground, LenziLit, LenziPageFrost } from '@lenzi/ui-kit/backgrounds';

import { Values } from '../../registry';

/** A page over blobs, frosted from under its first section down; scrolled, the frost covers the window and says so. */
@Component({
  selector: 'app-page-frost-demo',
  imports: [LenziBlobBackground, LenziLit, LenziPageFrost, MatCardModule],
  templateUrl: './page-frost-demo.html',
  styleUrl: './page-frost-demo.css',
})
export class PageFrostDemo {
  readonly values = input<Values>({});
  protected readonly raise = computed(() => Number(this.values()['raise'] ?? 56));
  protected readonly band = computed(() => Number(this.values()['band'] ?? 100));
  protected readonly blur = computed(() => Number(this.values()['blur'] ?? 56));

  protected readonly shade = computed(() => Number(this.values()['shade'] ?? 0.16));

  protected readonly covered = signal(false);
  protected readonly cards = Array.from({ length: 24 }, (_, i) => i + 1);
}
