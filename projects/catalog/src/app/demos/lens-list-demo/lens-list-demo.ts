import { Component, inject, input, signal } from '@angular/core';
import { LenziLensList, LenziLensListSpacing } from '@lenzi/ui-kit/backgrounds';

import { DemoEvents } from '../../shared/demo-events';
import { Values } from '../../registry';

/**
 * LenziLensList as the showcase has it (list layouts B7b, lenzi's "come definitiva"): B's entries, the tab bar's lens,
 * under it Pause and a dot an entry, the current one's shape into a filling bar; in its own panel here (the showcase's
 * has none: it is the panel). The chosen entry beside it.
 */
@Component({
  selector: 'app-lens-list-demo',
  imports: [LenziLensList],
  templateUrl: './lens-list-demo.html',
  styleUrl: './lens-list-demo.css',
})
export class LensListDemo {
  readonly values = input<Values>({});
  private readonly events = inject(DemoEvents);
  protected readonly items = [
    { name: 'Glass slider', caption: "A player's volume and progress" },
    { name: 'Glass switch', caption: 'A list of settings' },
    { name: 'Figure and delta', caption: 'A stock at a glance' },
    { name: 'Schedule grid', caption: 'A week of shifts' },
  ];
  protected readonly spacing: LenziLensListSpacing = { height: 72, x: 16, gap: 0, inset: 12 };
  protected readonly selected = signal(0);

  protected chose(index: number): void {
    this.selected.set(index);
    this.events.log(`chose ${this.items[index]?.name}`);
  }
}
