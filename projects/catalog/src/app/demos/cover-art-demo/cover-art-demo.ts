import { Component, computed, input } from '@angular/core';

import { LenziCoverArt } from '@lenzi/ui-kit/media';

import { Values } from '../../registry';

/** Covers as a source gives them: a picture, none (a new playlist), one that does not load, a person round. */
@Component({
  selector: 'app-cover-art-demo',
  imports: [LenziCoverArt],
  templateUrl: './cover-art-demo.html',
  styleUrl: './cover-art-demo.css',
})
export class CoverArtDemo {
  readonly values = input<Values>({});
  protected readonly named = computed(() => this.values()['named'] !== false);
}
