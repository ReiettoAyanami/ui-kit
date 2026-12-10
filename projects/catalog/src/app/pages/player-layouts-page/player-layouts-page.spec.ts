import { TestBed } from '@angular/core/testing';

import { PLAYER_LAYOUTS, PlayerLayoutsPage } from './player-layouts-page';

describe('PlayerLayoutsPage', () => {
  it('shows the kit’s bar and three proposals, each its own idea with its measures', () => {
    expect(new Set(PLAYER_LAYOUTS.map((layout) => layout.name)).size).toBe(3);
    const fixture = TestBed.createComponent(PlayerLayoutsPage);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('[data-bar]').length).toBe(4);
    expect(page.querySelector('lenzi-player-bar')).not.toBeNull();
    expect(page.querySelectorAll('lenzi-figure').length).toBe(20);
  });
});
