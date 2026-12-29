/** Written by tools/dares.ts. Ticks to stay under, or points to reach in the bowl, for a standard car on this physics. */
export const PHYSICS = 6
export const targets: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  'pass dry': {crossover: 5940, boxer: 6000, hatch: 5940, coupe: 5970, roadster: 6030, truck: 6150},
  'serpent dry': {crossover: 4950, boxer: 5010, hatch: 4950, coupe: 4920, roadster: 5010, truck: 5160},
  'coast dry': {crossover: 5340, boxer: 5190, hatch: 5100, coupe: 5160, roadster: 5310, truck: 5610},
  'bowl dry': {crossover: 12500, boxer: 9500, hatch: 10500, coupe: 19500, roadster: 16500, truck: 13000},
  'forest dry': {crossover: 5910, boxer: 5880, hatch: 5880, coupe: 6090, roadster: 5940, truck: 5850},
  'hills dry': {crossover: 7890, boxer: 7890, hatch: 7650, coupe: 7770, roadster: 8160, truck: 8160},
  'mesa dry': {crossover: 5670, boxer: 5640, hatch: 5670, coupe: 6060, roadster: 6000, truck: 5310},
  'coast rain': {crossover: 5520, boxer: 5490, hatch: 5400, coupe: 5520, roadster: 5580, truck: 5880},
  'proving dry': {crossover: 5190, boxer: 5100, hatch: 5010, coupe: 5070, roadster: 5190, truck: 5340},
  'pass snow': {crossover: 6750, boxer: 6780, hatch: 6750, coupe: 6810, roadster: 6930, truck: 7050},
  'quarry dry': {crossover: 3960, boxer: 3960, hatch: 3930, coupe: 3990, roadster: 3990, truck: 4080},
  'forest rain': {crossover: 6180, boxer: 6150, hatch: 6180, coupe: 6420, roadster: 6240, truck: 6090},
  'wood dry': {crossover: 8190, boxer: 7980, hatch: 8010, coupe: 8010, roadster: 8190, truck: 8310},
}
