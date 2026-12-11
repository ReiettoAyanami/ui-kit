import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChooseButton } from './choose-button';

const H = { option: 'h', name: 'H · Two lines', at: '2026-12-11T18:00:00.000Z' };

describe('ChooseButton', () => {
  let fixture: ComponentFixture<ChooseButton>;
  let server: HttpTestingController;

  async function make(option: string, { admin, chosen }: { admin: boolean; chosen: string | null }) {
    TestBed.configureTestingModule({ imports: [ChooseButton], providers: [provideHttpClient(), provideHttpClientTesting()] });
    server = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ChooseButton);
    fixture.componentRef.setInput('page', 'player-spacing');
    fixture.componentRef.setInput('option', option);
    fixture.componentRef.setInput('name', option === 'h' ? 'H · Two lines' : 'I · One line');
    fixture.detectChanges();
    server.expectOne('api/choices').flush({ pages: chosen ? { 'player-spacing': { ...H, option: chosen } } : {} });
    server.expectOne('api/session').flush({ configured: true, signedIn: admin, user: admin ? 'lenzi' : null, files: true });
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const text = () => (fixture.nativeElement as HTMLElement).textContent?.trim() ?? '';
  const button = () => (fixture.nativeElement as HTMLElement).querySelector('button');

  it('says which proposal is the one chosen, to everyone', async () => {
    await make('h', { admin: false, chosen: 'h' });
    expect(text()).toContain('Chosen');
    expect(button()).toBeNull();
  });

  it('shows the public nothing on the others', async () => {
    await make('i', { admin: false, chosen: 'h' });
    expect(text()).toBe('');
  });

  it('pressed by the admin, confirms its proposal as the page’s design', async () => {
    await make('i', { admin: true, chosen: 'h' });
    expect(text()).toContain('Choose this');
    button()!.click();
    const put = server.expectOne({ method: 'PUT', url: 'api/choices' });
    expect(put.request.body).toEqual({ page: 'player-spacing', option: 'i', name: 'I · One line' });
    put.flush({ pages: { 'player-spacing': { ...H, option: 'i', name: 'I · One line' } } });
    fixture.detectChanges();
    expect(text()).toContain('Chosen');
  });

  it('says why when the server refuses', async () => {
    await make('i', { admin: true, chosen: null });
    button()!.click();
    server.expectOne({ method: 'PUT', url: 'api/choices' }).flush({ detail: 'Only the admin changes the kit: sign in on the Admin page.' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(text()).toContain('sign in');
  });
});
