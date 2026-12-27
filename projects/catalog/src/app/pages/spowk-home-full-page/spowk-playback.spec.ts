import { TestBed } from '@angular/core/testing';

import { MY_PLAYLISTS } from './spowk-gateway-data';
import { SpowkPlayback } from './spowk-playback';

describe('SpowkPlayback', () => {
  const open = () => {
    TestBed.configureTestingModule({ providers: [SpowkPlayback] });
    const playback = TestBed.inject(SpowkPlayback);
    playback.queue.set(MY_PLAYLISTS);
    return playback;
  };

  it('Play loads a card; another keeps where the first was left', () => {
    const playback = open();
    playback.play(MY_PLAYLISTS[0]!);
    expect(playback.current()).toBe(MY_PLAYLISTS[0]!.id);
    expect(playback.item()?.title).toBe(MY_PLAYLISTS[0]!.title);
    playback.play(MY_PLAYLISTS[1]!);
    expect(playback.current()).toBe(MY_PLAYLISTS[1]!.id);
    expect(playback.left()).toEqual({ [MY_PLAYLISTS[0]!.id]: 0 });
  });

  it('Next and Previous go round the page’s cards; the bar’s play starts the first', () => {
    const playback = open();
    playback.toggle();
    expect(playback.current()).toBe(MY_PLAYLISTS[0]!.id);
    playback.move(-1);
    expect(playback.current()).toBe(MY_PLAYLISTS[MY_PLAYLISTS.length - 1]!.id);
    playback.move(1);
    expect(playback.current()).toBe(MY_PLAYLISTS[0]!.id);
  });

  it('nothing has progress before the track is decoded', () => {
    expect(open().progress(MY_PLAYLISTS[0]!)).toBe(0);
  });

  it('the sound’s level only for the card playing: the others 1, and they do not read it', () => {
    const playback = open();
    const level = vi.spyOn(playback.audio, 'level');
    expect(playback.levelOf(MY_PLAYLISTS[1]!)).toBe(1);
    expect(level).not.toHaveBeenCalled();
    playback.current.set(MY_PLAYLISTS[0]!.id);
    playback.audio.playing.set(true);
    playback.audio.level.set(0.6);
    expect(playback.levelOf(MY_PLAYLISTS[0]!)).toBe(0.6);
    expect(playback.levelOf(MY_PLAYLISTS[1]!)).toBe(1);
    playback.audio.playing.set(false);
  });
});
