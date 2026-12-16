import { Component, computed, input } from '@angular/core';

import { LenziSoundWave } from '@lenzi/ui-kit/media';

import { Values } from '../../registry';

/** A made-up track's loudness: parts that come and go, a beat, a little grain. */
export const PEAKS = Array.from({ length: 240 }, (_, i) => {
  const part = 0.5 + 0.35 * Math.sin(i / 18) * Math.sin(i / 7.3);
  const beat = i % 4 === 0 ? 0.2 : 0;
  return Math.min(1, Math.max(0.05, part + beat + 0.1 * Math.sin(i * 12.9898)));
});

/** A track's bars as wide as the demo: how much is played, its level and whether it plays from the parameters. */
@Component({
  selector: 'app-sound-wave-demo',
  imports: [LenziSoundWave],
  templateUrl: './sound-wave-demo.html',
  styleUrl: './sound-wave-demo.css',
})
export class SoundWaveDemo {
  readonly values = input<Values>({});
  protected readonly level = computed(() => Number(this.values()['level'] ?? 0.8));
  protected readonly playing = computed(() => this.values()['playing'] !== false);
  protected readonly progress = computed(() => Number(this.values()['progress'] ?? 0.4));
  protected readonly peaks = PEAKS;
}
