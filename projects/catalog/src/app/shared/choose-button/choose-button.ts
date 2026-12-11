import { Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { KitServer } from '../kit-server';
import { MockupChoices } from '../mockup-choices';

/**
 * A proposal's "Choose this" (lenzi, 2026-12-11: "quando mi fai i mockup ogni volta voglio un tasto che automaticamente
 * di conferma il design che voglio"): every proposal of a mockup page has one, next to its name. Pressed by the admin,
 * the proposal is the design chosen on its page, kept by the server (one a page: it replaces the one before). The
 * chosen one says so to everyone; to the public the others show nothing.
 */
@Component({
  selector: 'app-choose-button',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './choose-button.html',
  styleUrl: './choose-button.css',
})
export class ChooseButton {
  private readonly choices = inject(MockupChoices);
  protected readonly server = inject(KitServer);

  /** The mockup page, as its address without the first "/" ("player-spacing"). */
  readonly page = input.required<string>();
  /** The proposal's key on its page ("h"). */
  readonly option = input.required<string>();
  /** The proposal's name, as the page shows it ("H · Two lines"). */
  readonly name = input.required<string>();

  protected readonly chosen = computed(() => this.choices.pages()[this.page()]?.option === this.option());
  protected readonly saving = signal(false);
  protected readonly failed = signal<string | null>(null);

  protected choose(): void {
    this.saving.set(true);
    this.failed.set(null);
    this.choices.choose(this.page(), this.option(), this.name()).subscribe({
      next: () => this.saving.set(false),
      error: (error) => {
        this.saving.set(false);
        this.failed.set(error?.error?.detail ?? 'Not saved: is the kit’s server running?');
      },
    });
  }
}
