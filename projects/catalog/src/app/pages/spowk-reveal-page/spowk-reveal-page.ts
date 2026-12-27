import { ApplicationRef, Component, DOCUMENT, afterNextRender, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  LENZI_PALETTE_READER,
  LenziMediaCard,
  LenziPalette,
  LenziRevealShape,
  lenziCoverFailed,
  lenziPaletteStyle,
  lenziRevealFrom,
} from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { SpowkOpen } from '../../shared/spowk-open/spowk-open';
import { Card, RECENTLY_PLAYED, byLine, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { SPOWK_CHOSEN, typePaletteOf } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { REVEALS } from './spowk-reveals';

/** What a proposal's stage shows: the palette on it, and whose. */
interface StageColour {
  id: string | null;
  palette: LenziPalette | null;
}

/**
 * The album's colours spreading from the Play (lenzi, 2026-12-19: "fate in modo che l'animazione parta macchia d'olio a
 * partire dal play della card"): a stage for each proposal, four of the home's cards on it, a Play on each; pressed, the
 * album plays and its colours spread over the stage from the middle of that Play, as on the whole home (its accent, its
 * tinted background), in the proposal's shape. The cards keep their own colours. With reduced motion, a fade.
 */
@Component({
  selector: 'app-spowk-reveal-page',
  imports: [ChooseButton, LenziMediaCard, MatButtonModule, MockupComment, SpowkOpen],
  templateUrl: './spowk-reveal-page.html',
  styleUrl: './spowk-reveal-page.css',
  providers: [SpowkPlayback],
})
export class SpowkRevealPage {
  protected readonly pageKey = 'spowk-reveal';
  protected readonly proposals = REVEALS;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;
  protected readonly byLine = byLine;
  protected readonly edge = SPOWK_CHOSEN.edge;
  protected readonly cards: readonly Card[] = recentCards(RECENTLY_PLAYED).slice(0, 4);

  /** Each stage's colours, by proposal. */
  protected readonly colours = signal<Readonly<Record<string, StageColour>>>({});
  private readonly reader = inject(LENZI_PALETTE_READER);
  private readonly appRef = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);
  /** The Play pressed last, and when: where the stain starts. */
  private pressed: { button: Element; at: number } | null = null;

  constructor() {
    this.playback.queue.set(this.cards);
    afterNextRender(() => this.playback.prepare());
  }

  /** The stage's style: the album's accent and its tint on the background, as Spowk B; none, the theme's cyan. */
  protected styleOf(shape: LenziRevealShape): Record<string, string> {
    const palette = this.colours()[shape]?.palette;
    if (!palette) return {};
    return {
      ...lenziPaletteStyle(palette),
      '--mat-sys-primary': palette.primary,
      '--mat-sys-on-primary': palette.onPrimary,
      'background-color': `color-mix(in srgb, ${palette.tint} 55%, var(--mat-sys-surface-container-lowest))`,
    };
  }

  protected playingName(shape: LenziRevealShape): string {
    const id = this.colours()[shape]?.id;
    return this.cards.find((card) => card.id === id)?.title ?? 'Nothing yet';
  }

  /** A press on a stage: the Play it was on, for the stain's middle. */
  protected pressAt(event: PointerEvent): void {
    const button = (event.target as Element | null)?.closest?.('button');
    if (button) this.pressed = { button, at: event.timeStamp };
  }

  /** Play on a card of a stage: it plays, and a new album colours the stage from that Play. */
  protected async play(shape: LenziRevealShape, card: Card, stage: HTMLElement): Promise<void> {
    this.playback.play(card);
    if (this.colours()[shape]?.id === card.id) return;
    const from = this.origin(stage);
    const read = await (card.cover ? this.reader(card.cover, this.document) : Promise.resolve(typePaletteOf(card.id)));
    const palette = read ?? (card.cover && lenziCoverFailed(card.cover) ? typePaletteOf(card.id) : null);
    await lenziRevealFrom(
      stage,
      from,
      () => {
        this.colours.update((all) => ({ ...all, [shape]: { id: card.id, palette } }));
        this.appRef.tick();
      },
      this.document,
      { shape },
    );
  }

  /** Back to the theme's colours at once, to see a stain again from the first Play. */
  protected reset(shape: LenziRevealShape): void {
    this.colours.update((all) => ({ ...all, [shape]: { id: null, palette: null } }));
  }

  /** The Play just pressed in this stage, else the button with the focus (a key pressed), else none. */
  private origin(stage: HTMLElement): Element | null {
    const now = this.document.defaultView?.performance.now() ?? 0;
    if (this.pressed && stage.contains(this.pressed.button) && now - this.pressed.at < 2000) return this.pressed.button;
    const focused = this.document.activeElement;
    return focused && stage.contains(focused) ? focused : null;
  }
}
