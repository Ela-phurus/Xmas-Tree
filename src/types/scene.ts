export type ShimmerMode = 'aurora' | 'gilded' | 'prism' | 'pulse';

export type FireworkPhase = 'idle' | 'launching' | 'morphing' | 'holding';

export type GalaxyPhase = 'tree' | 'exploding' | 'galaxy' | 'reassembling';

export interface ShimmerThemeConfig {
  id: ShimmerMode;
  label: string;
  swatchClass: string;
  colorA: string;
  colorB: string;
  accentLight: string;
  shaderMode: number;
  speed: number;
}

export const DEFAULT_CAMERA_POSITION: [number, number, number] = [0, 4.9, 13.6];
export const DEFAULT_CAMERA_TARGET: [number, number, number] = [0, 4.15, 0];

export const GALAXY_CAMERA_POSITION: [number, number, number] = [0, 6.8, 19.4];
export const GALAXY_CAMERA_TARGET: [number, number, number] = [0, 4.35, 0];

export const SHIMMER_THEMES: ShimmerThemeConfig[] = [
  {
    id: 'aurora',
    label: 'Aurora Ice',
    swatchClass: 'bg-sky-300',
    colorA: '#7dd3fc',
    colorB: '#34d399',
    accentLight: '#93c5fd',
    shaderMode: 0,
    speed: 1.0,
  },
  {
    id: 'gilded',
    label: 'Gilded Gold',
    swatchClass: 'bg-amber-400',
    colorA: '#fde68a',
    colorB: '#f59e0b',
    accentLight: '#fcd34d',
    shaderMode: 1,
    speed: 0.95,
  },
  {
    id: 'prism',
    label: 'Starlight Prism',
    swatchClass: 'bg-purple-400',
    colorA: '#f472b6',
    colorB: '#38bdf8',
    accentLight: '#a5b4fc',
    shaderMode: 2,
    speed: 1.15,
  },
  {
    id: 'pulse',
    label: 'Silent Pulse',
    swatchClass: 'bg-slate-200',
    colorA: '#e0f2fe',
    colorB: '#6ee7b7',
    accentLight: '#bae6fd',
    shaderMode: 3,
    speed: 0.75,
  },
];
