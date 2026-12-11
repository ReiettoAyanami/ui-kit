import { getDebugNode } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LenziSceneBackground } from '@lenzi/ui-kit/backgrounds';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { HOME_PHONE_SCENE } from '../../scenes';
import { sceneToCode } from '../../shared/scene-code';
import { SceneViewPage, wallpaperFps } from './scene-view-page';

async function at(query: Record<string, string>) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } }],
  });
  const fixture = TestBed.createComponent(SceneViewPage);
  await vi.waitFor(async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('lenzi-scene, lenzi-status-message')).not.toBeNull();
  });
  return fixture.nativeElement as HTMLElement;
}

describe('SceneViewPage', () => {
  it("shows the link's scene, alone", async () => {
    const page = await at({ s: await sceneToCode(HOME_PHONE_SCENE) });
    expect(page.querySelector('lenzi-scene lenzi-blob-background')).not.toBeNull();
    expect(page.querySelector('lenzi-status-message')).toBeNull();
  });

  it('says so when the link holds no scene, and offers the maker', async () => {
    const page = await at({ s: 'nothing' });
    expect(page.querySelector('lenzi-scene')).toBeNull();
    expect(page.querySelector('a[href="/scenes/maker"]')).not.toBeNull();
  });

  it('as a wallpaper (&wallpaper), it moves without the focus, 24 a second, fewer px if the computer cannot keep up', async () => {
    const page = await at({ s: await sceneToCode(HOME_PHONE_SCENE), wallpaper: '' });
    const scene = getDebugNode(page.querySelector('lenzi-scene')!)!.componentInstance as LenziSceneBackground;
    expect(scene.pauseUnfocused()).toBe(false);
    expect(scene.fps()).toBe(24);
    expect(scene.adapt()).toBe(true);
  });

  it("takes the link's rate (&fps=), within 1 to 60; else a wallpaper's 24 or a page's 30", () => {
    expect(wallpaperFps(null, false)).toBe(30);
    expect(wallpaperFps(null, true)).toBe(24);
    expect(wallpaperFps('15', true)).toBe(15);
    expect(wallpaperFps('240', false)).toBe(60);
    expect(wallpaperFps('nope', true)).toBe(24);
    expect(wallpaperFps('0', false)).toBe(30);
  });
});
