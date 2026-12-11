import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { MockupChoices } from './mockup-choices';

const H = { option: 'h', name: 'H · Two lines', at: '2026-12-11T18:00:00.000Z' };

describe('MockupChoices', () => {
  let choices: MockupChoices;
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    choices = TestBed.inject(MockupChoices);
    server = TestBed.inject(HttpTestingController);
  });

  afterEach(() => server.verify());

  it('reads every page’s choice, and none without a server', () => {
    server.expectOne({ method: 'GET', url: 'api/choices' }).flush({ pages: { 'player-spacing': H } });
    expect(choices.pages()['player-spacing']).toEqual(H);
  });

  it('confirms a proposal, and the page knows at once', () => {
    server.expectOne('api/choices').flush('no server', { status: 502, statusText: 'Bad Gateway' });
    expect(choices.pages()).toEqual({});
    choices.choose('player-spacing', 'h', 'H · Two lines').subscribe();
    const put = server.expectOne({ method: 'PUT', url: 'api/choices' });
    expect(put.request.body).toEqual({ page: 'player-spacing', option: 'h', name: 'H · Two lines' });
    put.flush({ pages: { 'player-spacing': H } });
    expect(choices.pages()['player-spacing']?.option).toBe('h');
  });
});
