import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, of, tap } from 'rxjs';

/** A design chosen on a mockup page: the proposal's key and name, and when. */
export interface MockupChoice {
  option: string;
  name: string;
  at: string;
}

/**
 * The designs lenzi chose on the mockups (lenzi, 2026-12-11: "quando mi fai i mockup ogni volta voglio un tasto che
 * automaticamente di conferma il design che voglio"): one a page, kept by the server (.kit/choices.json), read by
 * everyone, chosen by the admin. Claude reads the file to know which proposal was chosen.
 */
@Injectable({
  providedIn: 'root',
})
export class MockupChoices {
  private readonly http = inject(HttpClient);

  /** Every page's choice, by page ("player-spacing"); empty until the server answers (or without one). */
  readonly pages = signal<Readonly<Record<string, MockupChoice>>>({});

  constructor() {
    this.http
      .get<{ pages: Record<string, MockupChoice> }>('api/choices')
      .pipe(catchError(() => of({ pages: {} })))
      .subscribe((answer) => this.pages.set(answer.pages ?? {}));
  }

  /** Confirms a proposal as the design chosen on its page (it replaces the one before); null takes the choice away. */
  choose(page: string, option: string | null, name = ''): Observable<{ pages: Record<string, MockupChoice> }> {
    return this.http
      .put<{ pages: Record<string, MockupChoice> }>('api/choices', { page, option, name })
      .pipe(tap((answer) => this.pages.set(answer.pages ?? {})));
  }
}
