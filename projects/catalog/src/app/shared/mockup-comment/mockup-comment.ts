import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { KitServer } from '../kit-server';
import { MockupComments } from '../mockup-comments';

/**
 * A proposal's textbox, under it (lenzi, 2026-12-11: "prima che scelgo fammi commentare i design con una textbox",
 * "Nella pagina le textbox"): the admin writes what they think of the design, Save keeps it (empty: takes it away).
 * Only the admin sees it. Next to "Choose this" on every proposal of a mockup page.
 */
@Component({
  selector: 'app-mockup-comment',
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './mockup-comment.html',
  styleUrl: './mockup-comment.css',
})
export class MockupComment {
  protected readonly server = inject(KitServer);
  private readonly comments = inject(MockupComments);

  /** The mockup page, as its address without the first "/". */
  readonly page = input.required<string>();
  /** The proposal's key on its page. */
  readonly option = input.required<string>();
  /** The proposal's name, as the page shows it. */
  readonly name = input.required<string>();

  /** What the server keeps for it. */
  protected readonly kept = computed(() => this.comments.pages()[this.page()]?.[this.option()]?.text ?? '');
  /** What the box holds. */
  protected readonly text = signal('');
  protected readonly changed = computed(() => this.text() !== this.kept());
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly failed = signal<string | null>(null);

  constructor() {
    // the box takes what the server keeps, when it comes (and when the proposal changes), unless something is typed
    effect(() => {
      const kept = this.kept();
      untracked(() => {
        if (!this.saving()) this.text.set(kept);
      });
    });
  }

  protected type(value: string): void {
    this.text.set(value);
    this.saved.set(false);
  }

  protected save(): void {
    this.saving.set(true);
    this.failed.set(null);
    this.comments.write(this.page(), this.option(), this.name(), this.text()).subscribe({
      next: () => {
        this.saving.set(false);
        this.saved.set(true);
      },
      error: (error) => {
        this.saving.set(false);
        this.failed.set(error?.error?.detail ?? 'Not saved: is the kit’s server running?');
      },
    });
  }
}
