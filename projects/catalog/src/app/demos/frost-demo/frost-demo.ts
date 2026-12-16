import { Component, computed, input } from '@angular/core';

import { LenziFrost } from '@lenzi/ui-kit/backgrounds';

import { Values } from '../../registry';

/** The home's frost over a photo: its lower part frosted, the edge sharp or soft from the parameters. */
@Component({
  selector: 'app-frost-demo',
  imports: [LenziFrost],
  templateUrl: './frost-demo.html',
  styleUrl: './frost-demo.css',
})
export class FrostDemo {
  readonly values = input<Values>({});
  protected readonly band = computed(() => Number(this.values()['band'] ?? 0));
}
