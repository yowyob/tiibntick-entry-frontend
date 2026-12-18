/** Shared palette for the hero maquette — color only on what matters. */
const LIGHT = {
  ground: '#EDEAE6',
  building: '#FFFFFF',
  buildingEdge: '#F0EEEC',
  buildingRoof: '#F7F6F4',
  road: '#E8E4DF',
  shadow: '#D6D0C8',
  client: '#1C1917',
  clientStroke: '#0C0A09',
  parcel: '#F97316',
  agency: '#F97316',
  agencySoft: '#FB923C',
  accentDoor: '#EA580C',
  sky: '#F7F6F4',
  carBody: '#FAFAF9',
  carGlass: '#94A3B8',
  carTire: '#171717',
  carLight: '#FDE68A',
} as const

const DARK: Record<keyof typeof LIGHT, string> = {
  ground: '#171513',
  building: '#24211E',
  buildingEdge: '#2C2824',
  buildingRoof: '#1D1B18',
  road: '#100F0D',
  shadow: '#0B0A09',
  client: '#E7E5E4',
  clientStroke: '#FAFAF9',
  parcel: '#F97316',
  agency: '#F97316',
  agencySoft: '#FB923C',
  accentDoor: '#EA580C',
  sky: '#12110F',
  carBody: '#3A3632',
  carGlass: '#5F7690',
  carTire: '#0A0A0A',
  carLight: '#FDE68A',
}

let current: Record<keyof typeof LIGHT, string> = LIGHT

/** Palette courante de la maquette : `setMaquetteTheme` la change, la scène se remonte ensuite (voir HeroCanvas). */
export const MAQUETTE = new Proxy({} as Record<keyof typeof LIGHT, string>, {
  get: (_t, key: string) => current[key as keyof typeof LIGHT],
})

export function setMaquetteTheme(theme: 'light' | 'dark') {
  current = theme === 'dark' ? DARK : LIGHT
}

/** Éclairage de la scène selon le thème. */
export const LIGHTING = {
  light: { ambient: 0.78, sun: 1.25, hemi: 0.42, hemiSky: '#ffffff', hemiGround: '#E8E4DF', contact: '#B0A89E', contactOpacity: 0.3 },
  dark: { ambient: 0.4, sun: 0.75, hemi: 0.22, hemiSky: '#8FA3BF', hemiGround: '#1D1B19', contact: '#000000', contactOpacity: 0.55 },
} as const

export const AGENCY_LOOP_SECONDS = 20
