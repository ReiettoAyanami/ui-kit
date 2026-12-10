import { Component, computed, input } from '@angular/core';

import { LenziSoundWave } from '@lenzi/ui-kit/media';

import { Values } from '../../registry';

/** A sound wave as wide as the demo: its level and whether it plays from the parameters. */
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
  protected readonly amplitude = computed(() => Number(this.values()['amplitude'] ?? 5));
}
