import { Component, computed, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

import { LenziGlassSlider, LenziGlassSwitch } from '@lenzi/ui-kit/backgrounds';

import { LIST_LENS_TUNING, LensList, ListLensTuning } from '../../shared/lens-list/lens-list';
import { USAGE_EXAMPLES, UsageExampleView } from '../../shared/usage-example/usage-example';

/**
 * A mockup of the showcase's list with the tab bar's lens (lenzi, 2026-12-06, the components page's list: "Rifacciamo
 * questa. Voglio che sia piú come la barra che abbiamo fatto ieri ... Fammi un mockup in una pagina separata", then
 * "l'effetto vetro é un po' strano, e ti prego dai una tinta viola al vetro"): the real slides, the list beside them
 * (LensList), the lens's and the panel's measures under them. Not in the kit: tried here first.
 */
@Component({
  selector: 'app-list-lens-page',
  imports: [LensList, LenziGlassSlider, LenziGlassSwitch, MatButtonModule, UsageExampleView],
  templateUrl: './list-lens-page.html',
  styleUrl: './list-lens-page.css',
})
export class ListLensPage {
  protected readonly examples = USAGE_EXAMPLES;
  protected readonly items = USAGE_EXAMPLES.map((example) => ({ name: example.name, caption: example.caption }));
  /** B8's measures: entries 48 tall, 16 to the words, none between (its names need their own 14), 12 in. */
  protected readonly spacing = { height: 48, x: 16, gap: 0, inset: 12 };
  /** The slide on show. */
  protected readonly current = signal(0);

  // the tuning, on the sliders and switches
  protected readonly growAlong = signal(Math.round(LIST_LENS_TUNING.growAlong * 100));
  protected readonly growAcross = signal(Math.round(LIST_LENS_TUNING.growAcross * 100));
  protected readonly tint = signal(Math.round(LIST_LENS_TUNING.tint * 100));
  protected readonly aberration = signal(Math.round(LIST_LENS_TUNING.aberration * 100));
  protected readonly thickness = signal(LIST_LENS_TUNING.thickness);
  /** The lens's frost ×10, on its slider. */
  protected readonly frost = signal(Math.round(LIST_LENS_TUNING.frost * 10));
  protected readonly capsule = signal(LIST_LENS_TUNING.capsule);
  protected readonly inColour = signal(LIST_LENS_TUNING.inColour);
  protected readonly panelTint = signal(Math.round(LIST_LENS_TUNING.panelTint * 100));
  protected readonly panelFrost = signal(LIST_LENS_TUNING.panelFrost);

  protected readonly tuning = computed<ListLensTuning>(() => ({
    growAlong: this.growAlong() / 100,
    growAcross: this.growAcross() / 100,
    tint: this.tint() / 100,
    aberration: this.aberration() / 100,
    thickness: this.thickness(),
    frost: this.frost() / 10,
    capsule: this.capsule(),
    inColour: this.inColour(),
    panelTint: this.panelTint() / 100,
    panelFrost: this.panelFrost(),
  }));

  protected reset(): void {
    this.growAlong.set(Math.round(LIST_LENS_TUNING.growAlong * 100));
    this.growAcross.set(Math.round(LIST_LENS_TUNING.growAcross * 100));
    this.tint.set(Math.round(LIST_LENS_TUNING.tint * 100));
    this.aberration.set(Math.round(LIST_LENS_TUNING.aberration * 100));
    this.thickness.set(LIST_LENS_TUNING.thickness);
    this.frost.set(Math.round(LIST_LENS_TUNING.frost * 10));
    this.capsule.set(LIST_LENS_TUNING.capsule);
    this.inColour.set(LIST_LENS_TUNING.inColour);
    this.panelTint.set(Math.round(LIST_LENS_TUNING.panelTint * 100));
    this.panelFrost.set(LIST_LENS_TUNING.panelFrost);
  }
}
