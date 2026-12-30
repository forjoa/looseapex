/** Written by tools/dares.ts. Ticks to stay under, or points to reach in the bowl, for a standard car on this physics. */
export const PHYSICS = 7
export const targets: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  'pass dry': {crossover: 5760, boxer: 5850, hatch: 5760, coupe: 5820, roadster: 5850, truck: 5850},
  'serpent dry': {crossover: 4680, boxer: 4740, hatch: 4710, coupe: 4710, roadster: 4770, truck: 4710},
  'coast dry': {crossover: 4890, boxer: 4980, hatch: 4830, coupe: 4920, roadster: 5070, truck: 5070},
  'bowl dry': {crossover: 15500, boxer: 25500, hatch: 35500, coupe: 30000, roadster: 25000, truck: 33000},
  'forest dry': {crossover: 5760, boxer: 5790, hatch: 5730, coupe: 5850, roadster: 5880, truck: 5730},
  'hills dry': {crossover: 7410, boxer: 7590, hatch: 7350, coupe: 7500, roadster: 7710, truck: 7680},
  'mesa dry': {crossover: 5490, boxer: 5490, hatch: 5490, coupe: 5880, roadster: 5820, truck: 5190},
  'coast rain': {crossover: 5220, boxer: 5280, hatch: 5160, coupe: 5250, roadster: 5340, truck: 5370},
  'proving dry': {crossover: 4830, boxer: 4950, hatch: 4830, coupe: 4890, roadster: 5010, truck: 4950},
  'pass snow': {crossover: 6660, boxer: 6690, hatch: 6660, coupe: 6720, roadster: 6840, truck: 6840},
  'quarry dry': {crossover: 3720, boxer: 3720, hatch: 3690, coupe: 3780, roadster: 3810, truck: 3750},
  'forest rain': {crossover: 6030, boxer: 6060, hatch: 6030, coupe: 6210, roadster: 6150, truck: 6000},
  'wood dry': {crossover: 7500, boxer: 7620, hatch: 7470, coupe: 7590, roadster: 7680, truck: 7710},
}
