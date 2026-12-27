import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PLAYER_WIDES, PlayerWidePage } from './player-wide-page';

describe('PlayerWidePage', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] }));

  it('A first (the wave grows, the default), then each use of the room: its bar on that `wide`, "Choose this" and notes', () => {
    const fixture = TestBed.createComponent(PlayerWidePage);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(PLAYER_WIDES[0]!.key).toBe('grow');
    const proposals = Array.from(element.querySelectorAll('.proposal'));
    expect(proposals.map((proposal) => proposal.querySelector('.name')?.textContent)).toEqual(PLAYER_WIDES.map((wide) => wide.name));
    expect(element.querySelectorAll('app-choose-button').length).toBe(PLAYER_WIDES.length);
    expect(element.querySelectorAll('app-mockup-comment').length).toBe(PLAYER_WIDES.length);
    PLAYER_WIDES.forEach((wide, i) => {
      const bar = proposals[i]!.querySelector('lenzi-player-bar')!;
      expect(bar.getAttribute('data-wide')).toBe(wide.key);
      // a song loaded: its title on the bar
      expect(bar.textContent).toContain('Coding at night');
    });
  });
});
