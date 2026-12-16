// Spowk's own scene for the mockup (lenzi, 2026-12-15: "più dinamico vuol dire lo SFONDO dietro la pagina (una scena di
// sfondo che si muove di più) ... una scena sua, diversa da quella della Home del kit"; "'Azzurro' vuol dire CIANO"):
// cyan lamps and a glass that wander, turn and are carried round by a slow current, never still; no boids (lenzi,
// 2026-12-11, Spowk: "rimuovi i boidi dallo sfondo principale"). Spowk's scene.ts takes it when lenzi chooses it.
// A plain data module (a scene is JSON).
import { LenziScene } from '@lenzi/ui-kit/backgrounds';

/** A slow loop round the window, carrying the blobs about without hurry. */
const LOOP = {
  points: [
    { x: 0.15, y: 0.3 },
    { x: 0.5, y: 0.15 },
    { x: 0.85, y: 0.35 },
    { x: 0.7, y: 0.75 },
    { x: 0.3, y: 0.8 },
    { x: 0.15, y: 0.3 },
  ],
  strengths: [90],
  width: 0.22,
};

export const SPOWK_CYAN_SCENE: LenziScene = {
  name: 'Spowk, cyan',
  blobs: [
    { material: 'lamp', size: 0.3, x: 0.8, y: 0.25, shapes: ['cookie9', 'flower', 'clover8'], colours: ['#00a5b8', '#0091c2'], hover: 0.12, spin: 1.2, weight: 0.8 },
    { material: 'lamp', size: 0.2, x: 0.2, y: 0.65, shapes: ['circle', 'cookie6'], colour: '#00c8c8', hover: 0.14, spin: 1.6, weight: 0.6 },
    { material: 'glass', size: 0.16, x: 0.55, y: 0.3, layer: 2, tint: 0.12, hover: 0.1, spin: 0.9 },
    { material: 'lamp', size: 0.07, x: 0.45, y: 0.15, shape: 'circle', colour: '#7ff7ff', hover: 0.18, weight: 0.4 },
    { material: 'lamp', size: 0.05, x: 0.9, y: 0.7, shape: 'circle', colour: '#40e0ff', hover: 0.18, weight: 0.4 },
  ],
  fleets: [],
  currents: [LOOP],
  throwable: false,
  glass: 'liquid',
};

/** On a phone: the same, lighter. */
export const SPOWK_CYAN_PHONE_SCENE: LenziScene = {
  name: 'Spowk, cyan, on a phone',
  blobs: [
    { material: 'lamp', size: 0.36, x: 0.7, y: 0.2, shapes: ['cookie9', 'flower'], colour: '#00a5b8', hover: 0.12, spin: 1.2 },
    { material: 'glass', size: 0.2, x: 0.4, y: 0.25, layer: 2, tint: 0.12, hover: 0.1, spin: 0.9 },
  ],
  fleets: [],
  currents: [LOOP],
  throwable: false,
  glass: 'liquid',
};
