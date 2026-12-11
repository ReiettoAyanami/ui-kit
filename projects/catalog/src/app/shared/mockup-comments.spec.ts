import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { KitServer } from './kit-server';
import { MockupComments } from './mockup-comments';

const SESSION = { configured: true, signedIn: true, user: 'lenzi', files: true };
const NOTE = { text: 'more air', name: 'A · Hero', at: '2026-12-11T20:00:00.000Z' };

describe('MockupComments', () => {
  let server: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
  });

  it('reads the notes only for the admin, and keeps a new one', () => {
    const comments = TestBed.inject(MockupComments);
    TestBed.tick();
    server.expectNone('api/comments');
    TestBed.inject(KitServer).session.set(SESSION);
    TestBed.tick();
    server.expectOne({ method: 'GET', url: 'api/comments' }).flush({ pages: {} });
    comments.write('spowk-recent', 'hero', 'A · Hero', 'more air').subscribe();
    const put = server.expectOne({ method: 'PUT', url: 'api/comments' });
    expect(put.request.body).toEqual({ page: 'spowk-recent', option: 'hero', name: 'A · Hero', text: 'more air' });
    put.flush({ pages: { 'spowk-recent': { hero: NOTE } } });
    expect(comments.pages()['spowk-recent']?.['hero']?.text).toBe('more air');
  });
});
