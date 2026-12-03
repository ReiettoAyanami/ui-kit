import { Component, inject } from '@angular/core';

import { LenziGlassOption, LenziGlassSegmented } from '@lenzi/ui-kit/backgrounds';

import { CpuGlassEngine, GlassMode } from '../cpu-glass/cpu-glass-engine';
import { CPU_POWERS, CpuPower } from '../cpu-glass/cpu-power';

/**
 * MOCKUP (branch cpu-glass-mockup, throwaway; lenzi, 2026-12-03: "un toggle sulla pagina originale cosí posso vedere
 * 1 se cambia 2 cosa e vorrei anche un toggle per varie potenze simulate"): in a corner of every page of the catalog,
 * who draws the glass (the GPU, as always, or the processor) and, on the processor, which one is simulated. F3 shows
 * what it costs (GlassDebug).
 */
@Component({
  selector: 'app-glass-toggles',
  imports: [LenziGlassSegmented],
  templateUrl: './glass-toggles.html',
  styleUrl: './glass-toggles.css',
  host: { 'data-cpu-glass-ignore': '' },
})
export class GlassToggles {
  protected readonly engine = inject(CpuGlassEngine);

  protected readonly modes: LenziGlassOption<GlassMode>[] = [
    { value: 'gpu', label: 'gpu' },
    { value: 'cpu', label: 'cpu' },
  ];

  protected readonly powers: LenziGlassOption<CpuPower>[] = (['low', 'high', 'physical'] as const).map((value) => ({ value, label: value }));

  protected readonly profiles = CPU_POWERS;

  protected setMode(mode: GlassMode | null): void {
    if (mode) this.engine.mode.set(mode);
  }

  protected setPower(power: CpuPower | null): void {
    if (power) this.engine.power.set(power);
  }
}
