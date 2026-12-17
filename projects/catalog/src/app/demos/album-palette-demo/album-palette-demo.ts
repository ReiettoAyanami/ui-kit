import { Component } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { LenziAlbumPalette, LenziCoverArt } from '@lenzi/ui-kit/media';

/** Covers and their palettes: three pictures, and one that does not load (the theme's cyan). */
@Component({
  selector: 'app-album-palette-demo',
  imports: [LenziAlbumPalette, LenziCoverArt, MatIconModule],
  templateUrl: './album-palette-demo.html',
  styleUrl: './album-palette-demo.css',
})
export class AlbumPaletteDemo {
  protected readonly covers = [
    { id: 'al-violet', name: 'Violet', src: 'demo/covers/p40.jpg' },
    { id: 'al-grain', name: 'Film Grain', src: 'demo/covers/p43.jpg' },
    { id: 'al-halogen', name: 'Halogen', src: 'demo/covers/p46.jpg' },
    { id: 'al-bezel', name: 'Bezel', src: 'demo/covers/missing.jpg' },
  ];
  protected readonly roles = ['primary', 'on-primary', 'container', 'on-container', 'tint'];
}
