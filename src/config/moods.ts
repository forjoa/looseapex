// Light, not weather: each mood repaints the palette and moves the sun. Nothing here
// touches grip, so a time on the daily stage never depends on the sky.
import { palette } from './palette.ts'

type Mood = Partial<Record<keyof typeof palette, string>> & { sunDir: [number, number, number]; sunPower: number; skyPower?: number }

export const moods = {
  golden: { sunDir: [0.62, 0.42, 0.66], sunPower: 3.4 },
  noon: {
    sunDir: [0.45, 0.8, 0.4], sunPower: 3.3,
    sun: '#fff1d6', skyTop: '#3c79bd', skyMid: '#a5cbe2', horizon: '#eef4f1', fog: '#bdd4df',
    hemiSky: '#cfe0f2', hemiGround: '#8c8a76', grass: '#6f9145', grassDry: '#a5a052',
  },
  dusk: {
    sunDir: [0.7, 0.24, 0.62], sunPower: 3.0,
    sun: '#ffb27e', skyTop: '#414a7c', skyMid: '#c98580', horizon: '#ffab74', fog: '#c0938f',
    hemiSky: '#aeb0d4', hemiGround: '#75686f', grass: '#74824a', grassDry: '#a98b50',
  },
  overcast: {
    sunDir: [0.35, 0.7, -0.3], sunPower: 1.9,
    sun: '#eef0f2', skyTop: '#8596ab', skyMid: '#b4bfca', horizon: '#d5dade', fog: '#bcc6ce',
    hemiSky: '#e0e8f0', hemiGround: '#8b8a84', grass: '#6b7d42', grassDry: '#969358',
  },
  dawn: {
    sunDir: [-0.66, 0.34, 0.58], sunPower: 3.0,
    sun: '#ffdcc0', skyTop: '#6f97c4', skyMid: '#efc0bb', horizon: '#ffe2cb', fog: '#e2c3c6',
    hemiSky: '#cdd3ee', hemiGround: '#8a7d82', grass: '#76894e', grassDry: '#ab9a5c',
  },
  rain: {
    sunDir: [0.4, 0.75, 0.35], sunPower: 1.25,
    sun: '#e3e9ee', skyTop: '#6d7b89', skyMid: '#8f9ca6', horizon: '#b4bfc4', fog: '#98a5ac',
    hemiSky: '#c6d2dc', hemiGround: '#6f7068', grass: '#566f3a', grassDry: '#7b7c46',
    dirt: '#6f5440', gravel: '#6b6258', rock: '#6c676a', rockDark: '#4b484e', rockTop: '#827e7c', sand: '#a8906c',
  },
  snowfall: {
    sunDir: [0.45, 0.6, 0.5], sunPower: 1.7,
    sun: '#f3f0ea', skyTop: '#a3aebd', skyMid: '#c3ccd6', horizon: '#e2e6ea', fog: '#ced5dd',
    hemiSky: '#dde6f0', hemiGround: '#a3a6b0', grass: '#b9bfc6', grassDry: '#cfd2d4',
    dirt: '#8f8883', gravel: '#c9ced8', rock: '#85828a', rockDark: '#5f5d68', rockTop: '#dfe4ec',
  },
  // Not for daily stages: these repaint the ground too.
  coast: {
    sunDir: [0.72, 0.3, 0.62], sunPower: 3.3,
    sun: '#ffd39a', skyTop: '#2f6fae', skyMid: '#8fc0d6', horizon: '#ffc583', fog: '#f4c294',
    hemiSky: '#cfdcf0', hemiGround: '#94826f',
    grass: '#84904a', grassDry: '#c0a55a', rock: '#a99884', rockDark: '#7d6d62', rockTop: '#c9b99f', gravel: '#b09c7e', sand: '#ecd3a0',
    peakFar: '#9a93b2', peakNear: '#8a8098', peakCap: '#c9b6b8',
  },
  dry: {
    sunDir: [0.55, 0.55, 0.5], sunPower: 3.4,
    sun: '#ffe7bd', skyTop: '#3f86c4', skyMid: '#a9cfe0', horizon: '#f6e6c4', fog: '#dccfae',
    hemiSky: '#d2e0ee', hemiGround: '#a0885c',
    grass: '#b39a4e', grassDry: '#d0b166', rock: '#a5937c', rockDark: '#7c6a58', rockTop: '#c4b08e', gravel: '#c3ad86', sand: '#d9c299',
    peakFar: '#a49a92', peakNear: '#97886f', peakCap: '#b7a582',
  },
  mist: {
    sunDir: [0.5, 0.55, 0.62], sunPower: 2.7,
    sun: '#ffedc4', skyTop: '#a9bcb8', skyMid: '#c3d0c4', horizon: '#ece9cf', fog: '#bccbbd',
    hemiSky: '#d5e2d8', hemiGround: '#6d6a52',
    grass: '#566b38', grassDry: '#7c7a42', dirt: '#8a694c', gravel: '#6b5f48', rock: '#7d8078', rockDark: '#565c55', rockTop: '#7f9068',
  },
  // The forest when the sun comes in under the branches.
  amber: {
    sunDir: [0.6, 0.36, 0.66], sunPower: 3.4,
    sun: '#ffd08a', skyTop: '#8f9fb0', skyMid: '#e8c79a', horizon: '#ffdca0', fog: '#dcbf94',
    hemiSky: '#d8d6d0', hemiGround: '#7a6a4c',
    grass: '#6d7436', grassDry: '#a08a42', gravel: '#7d6a4c', rock: '#85807a', rockDark: '#5c5a54', rockTop: '#8f8f66',
  },
  // A mountain in Japan in April, late in the afternoon.
  sakura: {
    sunDir: [0.66, 0.36, 0.6], sunPower: 3.2,
    sun: '#ffd9b4', skyTop: '#5e8fc4', skyMid: '#e6c4cc', horizon: '#ffdcc4', fog: '#dcc3c8',
    hemiSky: '#d2d6ee', hemiGround: '#7d7470',
    grass: '#5f7d42', grassDry: '#8b9a52', rock: '#7e7c80', rockDark: '#575560', rockTop: '#8f9a80', gravel: '#8a8076',
    peakFar: '#8f9cc0', peakNear: '#6f86a0', peakCap: '#fdf6f4',
  },
  harbour: {
    sunDir: [0.7, 0.28, 0.5], sunPower: 3.0,
    sun: '#ffc48c', skyTop: '#4b74ad', skyMid: '#dcae9c', horizon: '#ffc48e', fog: '#d3b3a6',
    hemiSky: '#c8cfe6', hemiGround: '#7f7a7c', grass: '#8f8f8c', grassDry: '#9a9790', rock: '#8b8a8c', rockDark: '#6a686e', gravel: '#8f8c88', sand: '#a7a29a',
    peakFar: '#8c96b8', peakNear: '#75809e', peakCap: '#fff1e2',
  },
  // The drizzle of the mountains of Veracruz: wet green, white air, and the sun not far behind it.
  chipichipi: {
    sunDir: [0.5, 0.6, 0.55], sunPower: 2.6,
    sun: '#fff0d2', skyTop: '#8fb0c4', skyMid: '#c6d6d8', horizon: '#f0ead6', fog: '#c3d2cf',
    hemiSky: '#dbe6e6', hemiGround: '#6f7058',
    grass: '#4c7a35', grassDry: '#6f8f3e', dirt: '#8a5a40', gravel: '#77695a', rock: '#73766c', rockDark: '#4f534c', rockTop: '#6f8a56',
    peakFar: '#8fa3b4', peakNear: '#6f8f86', peakCap: '#f6fafb',
  },
  // Goes on top of any other: only the light, the ground stays what it is.
  night: {
    sunDir: [0.62, 0.42, 0.6], sunPower: 0.8, skyPower: 1.05,
    sun: '#b4c6ff', skyTop: '#0a1030', skyMid: '#1f2c5e', horizon: '#46508a', fog: '#1c2850',
    hemiSky: '#7f90d0', hemiGround: '#3a3856',
    peakFar: '#2b3768', peakNear: '#212b55', peakCap: '#6a78ac',
  },
  desert: {
    sunDir: [-0.55, 0.52, 0.5], sunPower: 3.5,
    sun: '#ffe3b8', skyTop: '#3f7fb8', skyMid: '#a9cbd6', horizon: '#ffe0b0', fog: '#e9c7a2',
    hemiSky: '#cfdcec', hemiGround: '#a87a5c',
    grass: '#c58a55', grassDry: '#d9a768', dirt: '#b5744a', gravel: '#bd8256',
    rock: '#b9653f', rockDark: '#8d4630', rockTop: '#d08a5c',
    peakFar: '#b98a86', peakNear: '#a9685a', peakCap: '#d99a76',
  },
} as const satisfies Record<string, Mood>

export type MoodId = keyof typeof moods

/** Call before anything visual is built: materials pick their colours once. */
export function applyMood(id: MoodId, night = false) {
  const { sunDir: _d, sunPower: _p, skyPower: _s, ...colours } = moods[id] as Mood
  Object.assign(palette, colours)
  if (night) applyMood('night')
}
export const lightOf = (id: MoodId, night = false): Mood => moods[night ? 'night' : id]
