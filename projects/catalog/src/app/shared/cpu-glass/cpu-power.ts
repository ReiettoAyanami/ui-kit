// MOCKUP (branch cpu-glass-mockup, throwaway; lenzi, 2026-12-03: "un toggle per varie potenze simulate low, high e
// phisical (phisical meaning tutto) e low simulando un celeron, high un i3"). A plain data module (no schematic makes one).
//
// A slower processor is simulated by making each piece of glass work last longer: what it took here, times how much
// slower the processor is on one thread (PassMark's single thread rating, cpubenchmark.net, read 2026-12-03), and by
// fewer workers (its threads, one or more left to the page). This computer is measured when the page opens (the same
// filter on the same picture, `calibrate` in the worker) against what it took on lenzi's Ryzen 5 9600X, so the
// simulation holds on another computer too. An estimate: PassMark is not this filter, and a real Celeron's memory, cache
// and turbo are not simulated.

export type CpuPower = 'low' | 'high' | 'physical';

export interface CpuPowerProfile {
  label: string;
  /** The processor it simulates. */
  model: string;
  /** PassMark single thread rating; null: this computer as it is. */
  singleThread: number | null;
  /** Its threads, and the workers the glass gets of them. */
  threads: number | null;
  workers: number | null;
}

export const CPU_POWERS: Readonly<Record<CpuPower, CpuPowerProfile>> = {
  // Gemini Lake Refresh, 2 cores, 2 threads: the cheap laptops' Celeron (PassMark single thread 1122)
  low: { label: 'Low', model: 'Celeron N4020', singleThread: 1122, threads: 2, workers: 1 },
  // Alder Lake U, 2 performance and 4 efficient cores, 8 threads (PassMark single thread 3115, 2026)
  high: { label: 'High', model: 'Core i3-1215U', singleThread: 3115, threads: 8, workers: 3 },
  physical: { label: 'Physical', model: 'this computer', singleThread: null, threads: null, workers: null },
};

/** lenzi's computer, where the reference was measured. */
export const REFERENCE_CPU = { model: 'Ryzen 5 9600X', singleThread: 4569 } as const;

/**
 * The calibration's picture on the reference computer, ms: the fastest of its runs, measured by the engine when the
 * catalog's glass is switched to cpu (headless Chrome 158 on the GPU, 2026-12-03: 6.8 and 6.9 ms; 8.5 to 10.3 ms when the
 * page opens in cpu, busier: this computer then looks slower, the simulation a little less slow).
 */
export const REFERENCE_CALIBRATION_MS = 6.8;
