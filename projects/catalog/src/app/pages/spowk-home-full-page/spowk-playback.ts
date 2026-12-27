import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { DEMO_TRACK, DemoAudio } from '../../demos/demo-audio';
import { Card, byLine } from './spowk-gateway-data';

/**
 * What a Spowk mockup page plays, as Spowk's player would: the cards are what plays (the test track for each), the one
 * loaded plays or pauses, another starts from where it was left; Previous and Next go through the page's cards. One per
 * page (provide it in the page), the audio the catalog's (DemoAudio).
 */
@Injectable()
export class SpowkPlayback {
  readonly audio = inject(DemoAudio);

  /** The page's cards, in the order Previous and Next go through them. */
  readonly queue = signal<readonly Card[]>([]);
  /** What is loaded (its card's id), playing or paused; where each other one was left, in seconds. */
  readonly current = signal<string | null>(null);
  /**
   * The last collection put in play: the card (or hero) whose Play was pressed, or the first one the bar's play started;
   * Previous and Next change what is loaded, never this (lenzi, 2026-12-19: "deve essere il colore dell'ultima
   * collection messa in play"). What the window's colours follow.
   */
  readonly collection = signal<string | null>(null);
  readonly left = signal<Record<string, number>>({});
  readonly currentCard = computed(() => this.queue().find((card) => card.id === this.current()) ?? null);
  /** What the player bar shows. */
  readonly item = computed(() => {
    const card = this.currentCard();
    return card ? { title: card.title, by: byLine(card), cover: card.cover } : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.audio.stop());
  }

  /** Decodes the test track (its wave for the cards) without playing it. */
  prepare(): void {
    this.audio.prepare(DEMO_TRACK);
  }

  isPlaying(card: Card): boolean {
    return this.current() === card.id && this.audio.playing();
  }

  /**
   * How loud a card's sound is now: the sound's level for the one playing, 1 for the others (a card shows the level only
   * playing). Only the playing card reads the level, so only its view is checked again when it changes (ten times a
   * second), never the whole page's cards.
   */
  levelOf(card: Card): number {
    return this.isPlaying(card) ? this.audio.level() : 1;
  }

  /** How far it got, 0 to 1: where it is while it is loaded, else where it was left. */
  progress(card: Card | null): number {
    const duration = this.audio.duration();
    if (!duration || !card) return 0;
    const at = this.current() === card.id ? this.audio.position() : (this.left()[card.id] ?? 0);
    return Math.min(1, at / duration);
  }

  /** Play on a card: the one loaded plays or pauses; another plays from where it was left. */
  play(card: Card): void {
    this.collection.set(card.id);
    this.load(card);
  }

  /** Loads a card (Play, or Previous and Next): the one loaded plays or pauses; another plays from where it was left. */
  private load(card: Card): void {
    const current = this.current();
    if (current === card.id) {
      this.audio.toggle();
      return;
    }
    if (current) this.left.update((left) => ({ ...left, [current]: this.audio.position() }));
    this.current.set(card.id);
    void this.audio.play(DEMO_TRACK, this.left()[card.id] ?? 0);
  }

  /** The bar's play and pause: what is loaded, or the first card. */
  toggle(): void {
    const first = this.queue()[0];
    if (this.currentCard()) this.audio.toggle();
    else if (first) this.play(first);
  }

  /** Previous and Next: the card before or after in the queue, its collection's colours not taken. */
  move(by: 1 | -1): void {
    const queue = this.queue();
    if (!queue.length) return;
    const index = queue.findIndex((card) => card.id === this.current());
    this.load(queue[(index + by + queue.length) % queue.length]!);
  }
}
