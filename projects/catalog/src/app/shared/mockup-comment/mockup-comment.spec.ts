import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { KitServer } from '../kit-server';
import { MockupComment } from './mockup-comment';

describe('MockupComment', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  const open = () => {
    const fixture = TestBed.createComponent(MockupComment);
    fixture.componentRef.setInput('page', 'spowk-recent');
    fixture.componentRef.setInput('option', 'hero');
    fixture.componentRef.setInput('name', 'A · Hero');
    fixture.detectChanges();
    return fixture;
  };

  it('shows nothing to the public', () => {
    expect((open().nativeElement as HTMLElement).querySelector('textarea')).toBeNull();
  });

  it('gives the admin the note kept, and saves what they type', () => {
    TestBed.inject(KitServer).session.set({ configured: true, signedIn: true, user: 'lenzi', files: true });
    const fixture = open();
    const server = TestBed.inject(HttpTestingController);
    server.expectOne('api/comments').flush({ pages: { 'spowk-recent': { hero: { text: 'wider lists', name: 'A · Hero', at: '2026-12-11T20:00:00Z' } } } });
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const box = element.querySelector('textarea')!;
    expect(box.value).toBe('wider lists');
    const button = element.querySelector('button')!;
    expect(button.disabled).toBe(true);
    box.value = 'wider lists, smaller hero';
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    button.click();
    const put = server.expectOne({ method: 'PUT', url: 'api/comments' });
    expect(put.request.body.text).toBe('wider lists, smaller hero');
    put.flush({ pages: { 'spowk-recent': { hero: { text: 'wider lists, smaller hero', name: 'A · Hero', at: '2026-12-11T20:01:00Z' } } } });
    fixture.detectChanges();
    expect(element.querySelector('.saved')?.textContent).toContain('Saved');
  });
});
