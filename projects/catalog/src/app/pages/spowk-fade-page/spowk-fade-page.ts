import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LenziGlassOption, LenziGlassSegmented } from '@lenzi/ui-kit/backgrounds';
import { LenziCardEdge, LenziCardFade, LenziCoverFit, LenziMediaCard, LenziPlayerBar } from '@lenzi/ui-kit/media';

import { ChooseButton } from '../../shared/choose-button/choose-button';
import { MockupChoices } from '../../shared/mockup-choices';
import { MockupComment } from '../../shared/mockup-comment/mockup-comment';
import { SpowkOpen } from '../../shared/spowk-open/spowk-open';
import { MY_PLAYLISTS, RECENTLY_PLAYED, byLine, recentCards } from '../spowk-home-full-page/spowk-gateway-data';
import { PROPOSALS as EDGES, SPOWK_CHOSEN } from '../spowk-home-full-page/spowk-home-full-page';
import { SpowkPlayback } from '../spowk-home-full-page/spowk-playback';
import { SPOWK_FROST_LAYERS, SpowkMosaic, SpowkMosaicLayout, SpowkMosaicSection } from '../spowk-mosaic-page/spowk-mosaic/spowk-mosaic';

interface FadeProposal {
  key: LenziCardFade;
  name: string;
  note: string;
  layout: SpowkMosaicLayout;
}

export const FADES: readonly FadeProposal[] = [
  {
    key: 'short',
    name: 'Now · The home’s mask',
    note: 'As it is, to compare: clear, then whole from the band’s last third; the blur comes in all at once, so you see a line. (P, progressive, and Q, softer mask, are off this page: still a wall over 40 px; they stay in the kit.)',
    layout: 'strip',
  },
  {
    key: 'half',
    name: 'R · Half the way',
    note: 'As high as now, the words where they are. The blur comes in from nothing at the frost’s top and is whole at half its height, on an S curve; the tint and the grain on the same curve. Blur about a third less than now (38 px instead of 56), tint and grain a quarter lighter, so the cover shows through; the words on a soft shadow. The small squares the same round Play.',
    layout: 'strip',
  },
  {
    key: 'two-thirds',
    name: 'S · Two thirds, medium',
    note: 'As R, but the blur reaches whole only at two thirds of the frost’s height: a longer, gentler way in, the cover clearer above the title. Medium: 38 px, tint and grain a quarter lighter.',
    layout: 'strip',
  },
  {
    key: 'two-thirds-light',
    name: 'S· · Two thirds, light',
    note: 'S a little lighter, to compare with the medium beside it: 32 px, tint and grain a third lighter. The cover’s shapes show a little more; the words on the same soft shadow.',
    layout: 'strip',
  },
  {
    key: 'late-tint',
    name: 'T · Tint later',
    note: 'S’s blur (two thirds, medium), but the tint and the grain start only a quarter of the way down and are whole near the foot: the top of the frost only blurred, the darkening under the words alone.',
    layout: 'strip',
  },
  // the new ones (lenzi, 2026-12-19: "il fade/blur si esente piú del grain che dovrebbe fadare di piú"; "la fine del blur,
  // la sfumatura dello stesso e quanto questa é netta devono essere le stesse, troppo netta, sarebbe da scurire un
  // pelissimo"): blur, grain and tint on one curve, ending together, much softer, a little darker
  {
    key: 'even',
    name: 'U · One curve for all three',
    note: 'Blur, grain and tint start at the same line, the frost’s top edge, and are whole at the same depth, four fifths of the way down, on one smoother S curve (flat where it starts, so no edge): none of them comes out past the others or ends sharper. The blur is 38 px, on the very curve of the tint and the grain. Tint a hair darker than S (19 % instead of 15 %).',
    layout: 'strip',
  },
  {
    key: 'dissolve',
    name: 'V · The grain scatters in',
    note: 'U’s curve and blur, but the grain does not grow fainter towards the top: it thins out into specks, each as strong as at the foot, fewer and fewer up to the same top edge (a tenth of the way, a tenth of the specks). Blur, grain and tint end at the same line, four fifths whole, on the same smoother S; tint 19 %. The small squares the same, round Play: the specks thin out on the blur’s own circle, to the same edge.',
    layout: 'strip',
  },
  {
    key: 'haze',
    name: 'W · The album’s own haze',
    note: 'U’s curve, but the darkening is the album’s own dark colour (its palette’s tint, half of it) instead of grey: the foot turns a deep shade of the cover, as the Play does. Blur, grain and tint start together at the frost’s top and are whole at four fifths, on the same smoother S.',
    layout: 'strip',
  },
]

/**
 * Spowk's card fade (lenzi, 2026-12-15: "per quelli grandi tieni dal basso ma aumenta la sfumatura un pochino. é troppo
 * netta così", and the small squares "un radiale dal che parte dal play"; then "il blur deve sì arrivare alla stessa
 * altezza, ma il blur deve essere meno netto": as high, softer; then "i blur sono ancora dei muri" and "abbassa i blur
 * per permetter che si veda l'immagine", "non esagerato troppo": a much longer way in, a lighter blur): the strip of Playlists and albums (the
 * baseline), as it is and once per softer fade (the kit card's `fade`); its small squares round from Play in all. The
 * cards' edge and low are the ones chosen.
 */
@Component({
  selector: 'app-spowk-fade-page',
  imports: [ChooseButton, RouterLink, LenziGlassSegmented, LenziMediaCard, LenziPlayerBar, MockupComment, SpowkMosaic, SpowkOpen],
  templateUrl: './spowk-fade-page.html',
  styleUrl: './spowk-fade-page.css',
  providers: [SpowkPlayback],
})
export class SpowkFadePage {
  protected readonly pageKey = 'spowk-fade';
  protected readonly proposals = FADES;
  protected readonly playback = inject(SpowkPlayback);
  protected readonly audio = this.playback.audio;

  protected readonly strip: readonly SpowkMosaicSection[] = [
    { title: 'Playlists and albums', cards: [...MY_PLAYLISTS, ...recentCards(RECENTLY_PLAYED)] },
  ];

  /** Covers with fine lines, light and dark, where a fade shows most: one at a time in the row of all the fades. */
  protected readonly sampleOptions: LenziGlassOption<string>[] = [
    { value: 'al-tide', label: 'Car' },
    { value: 'pl-weekly', label: 'Boat' },
    { value: 'al-violet', label: 'Cat' },
    { value: 'pl-city', label: 'Tower' },
  ];
  protected readonly sampleId = signal('al-tide');
  protected readonly sample = computed(() => this.strip[0]!.cards.find((card) => card.id === this.sampleId())!);
  protected readonly byLine = byLine;

  private readonly choices = inject(MockupChoices);
  /** As on the whole home: low cards L, the covers round their detail, one blur (lenzi's choices). */
  protected readonly low = SPOWK_CHOSEN.low;
  protected readonly frostLayers = SPOWK_FROST_LAYERS;
  protected readonly coverFit = computed(() => (this.choices.pages()['spowk-crop']?.option as LenziCoverFit | undefined) || SPOWK_CHOSEN.crop);
  protected readonly edge = computed(() => (this.choices.pages()['spowk-home']?.option as LenziCardEdge | undefined) || EDGES[0]!.key);

  constructor() {
    this.playback.queue.set(this.strip[0]!.cards);
    afterNextRender(() => this.playback.prepare());
  }
}
