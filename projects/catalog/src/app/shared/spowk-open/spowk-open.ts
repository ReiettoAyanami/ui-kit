import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { MockupChoices } from '../mockup-choices';

/** The choices of Spowk's home still open on 2026-12-21: each page's key (its address too) and what is chosen there. */
export const SPOWK_OPEN: readonly { page: string; label: string }[] = [
  { page: 'spowk-fade', label: 'Card fade' },
  { page: 'spowk-fonts', label: 'Title font' },
  { page: 'spowk-reveal', label: 'Colour from Play' },
  { page: 'spowk-small-title', label: 'Small titles' },
  { page: 'spowk-arrows', label: 'Strip arrows' },
  { page: 'spowk-resume', label: 'Resume cards' },
];

/**
 * The way through the choices of Spowk's home still open: the home, then a page for each, with a check once its design
 * is chosen (read from the choices' server). On each of those pages and on the home alone.
 */
@Component({
  selector: 'app-spowk-open',
  imports: [MatButtonModule, MatIconModule, RouterLink, RouterLinkActive],
  templateUrl: './spowk-open.html',
  styleUrl: './spowk-open.css',
})
export class SpowkOpen {
  private readonly choices = inject(MockupChoices);
  protected readonly steps = computed(() => SPOWK_OPEN.map((step) => ({ ...step, chosen: this.choices.pages()[step.page]?.name ?? null })));
}
