import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';

import { KitServer } from './kit-server';

/** A note on a proposal: its text, the proposal's name, and when. */
export interface MockupNote {
  text: string;
  name: string;
  at: string;
}

type Notes = Readonly<Record<string, Readonly<Record<string, MockupNote>>>>;

/**
 * lenzi's notes on the mockups' proposals (lenzi, 2026-12-11: "prima che scelgo fammi commentare i design con una
 * textbox", "Nella pagina le textbox"): a text a proposal, kept by the server (.kit/comments.json), the admin's only.
 * Claude reads the file to know what lenzi thinks of each design.
 */
@Injectable({
  providedIn: 'root',
})
export class MockupComments {
  private readonly http = inject(HttpClient);
  private readonly server = inject(KitServer);

  /** Every note, by page then by proposal; empty unless the admin is signed in. */
  readonly pages = signal<Notes>({});

  constructor() {
    effect(() => {
      if (!this.server.admin()) {
        this.pages.set({});
        return;
      }
      this.http
        .get<{ pages: Notes }>('api/comments')
        .pipe(catchError(() => of({ pages: {} })))
        .subscribe((answer) => this.pages.set(answer.pages ?? {}));
    });
  }

  /** Keeps a proposal's note; an empty text takes it away. */
  write(page: string, option: string, name: string, text: string): Observable<{ pages: Notes }> {
    return this.http
      .put<{ pages: Notes }>('api/comments', { page, option, name, text })
      .pipe(tap((answer) => this.pages.set(answer.pages ?? {})));
  }
}
