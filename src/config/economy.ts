/**
 * Everything that decides what driving is worth, in one place. Points are earned by the meter in
 * sim/meter.ts, in the browser and again on the server, so a change here is a change on both: raise
 * RATES with it, and runs driven on the old numbers are turned away from the leagues instead of
 * being paid differently in two places.
 */
export const RATES = 2

/** What a point was earned with. The order is the order they are listed in. */
export const EARNED = ['drift', 'pass', 'pace', 'clean', 'daily', 'welcome'] as const
export type Reason = (typeof EARNED)[number]

export const economy = {
  /** Sideways: an angle (rad) that begins to count, one that pays in full, and the speed (m/s) it takes. */
  drift: {
    from: 0.17, full: 0.7, speed: 6,
    /** Points per metre slid at the full angle. On a road only new road pays: circles on the spot are worth nothing. */
    metre: 0.45,
    /**
     * In the bowl, points per point on its own board, which already knows about angle, speed and
     * chains. A circle can be held there without touching anything, so most of it is paid for
     * cleared zones: `idle` is the share without one, and `zones` of them pay in full.
     */
    arena: 0.0025, idle: 0.12, zones: 3,
  },
  /** Near misses on the highway, times the root of the multiplier: a long chain pays, but never runs away. */
  pass: { close: 3, razor: 7, threaded: 8 },
  /** A finished run, per kilometre, times how good the pace was: hardly anything at `slow` of the ideal time, all of it at `fast`. */
  pace: { km: 45, slow: 0.4, fast: 0.85, least: 0.08 },
  /** Share of the pace on top when nothing was hit and nobody had to be put back. */
  clean: 0.5,
  /** Losing this much speed in one tick, m/s, is hitting something. */
  hit: 3,
  /** The roads of the day pay a little more: everyone is on them. */
  daily: 1.25,
  /** The most one run can be worth, whatever happens in it. */
  most: 5000,
  /** For what was done before there were points, once: per highway goal, per day driven, and at most. */
  welcome: { goal: 40, day: 25, most: 1500 },
} as const

/** For the first run of a day that pays anything: seven days, and then again. Turning up pays nothing by itself. */
export const week: readonly number[] = [100, 150, 200, 250, 300, 400, 600]
/** Colours for the rims that come with the seventh day, week after week, and from nowhere else. */
export const weekly: readonly string[] = ['sunset', 'ice', 'galaxy']

/** What a point can be put into. The order is the order of the digits in a car's key. */
export const STATS = ['power', 'speed', 'grip', 'drift', 'brakes'] as const
export type Stat = (typeof STATS)[number]

/**
 * The workshop. Every car has five points to give away for nothing, and up to fifteen with AP. Up
 * costs one, down gives it back, as often as anybody likes. Five points are for everyone, so a car
 * with five is on the same board as any other; more than that, or an engine from another car, is
 * the open class, with boards of its own.
 */
export const workshop = {
  /** The bike is left as it is: with more power it only falls over more often. */
  cars: ['crossover', 'boxer', 'hatch', 'coupe', 'roadster', 'truck', 'six', 'rotary', 'fastback', 'tourer', 'saloon', 'pocket', 'sedan', 'hyper'] as readonly string[],
  free: 5,
  most: 15,
  /** The most that goes into one thing. */
  each: 5,
  /** AP for the sixth point, the seventh, and so on. */
  price: [500, 700, 900, 1200, 1600, 2000, 2600, 3200, 4000, 5000],
  /** Engines that fit another car, and what the swap costs. The last one is meant to take weeks. */
  engines: { boxer: 2500, rotary: 3500, fastback: 4500, six: 6000, saloon: 7500, hyper: 40_000 } as Readonly<Record<string, number>>,
  /**
   * An engine much bigger than the hole it goes into: kilos on top, and metres they move the centre
   * of mass forward. It brings longer gears, pulls like nothing else and does not want to turn. The others weigh about
   * what they replace, and runs driven with them stay what they were.
   */
  heavy: { hyper: { mass: 260, nose: 0.13, gears: 1.3 } } as Readonly<Record<string, { mass: number; nose: number; gears: number }>>,
  /** Tyres, per car: what they cost, and shares of the standard car's number. None is better everywhere. */
  tyres: {
    drift: { price: 1500, front: 0.01, rear: -0.035, carry: 0.1, loose: 0, rolling: 0 },
    gravel: { price: 3000, front: -0.075, rear: -0.07, carry: 0, loose: 0.16, rolling: -0.12 },
    sport: { price: 6000, front: 0.06, rear: 0.065, carry: 0, loose: -0.2, rolling: 0.15 },
  } as Readonly<Record<string, { price: number; front: number; rear: number; carry: number; loose: number; rolling: number }>>,
  /** What one point is worth: shares of the standard car's number, unless it says otherwise. */
  one: {
    power: { power: 0.045, force: 0.022 },
    speed: { drag: -0.05, gears: 0.014 },
    grip: { tyres: 0.011, corner: 0.02 },
    /** Lets go sooner, holds its speed better, and has more lock to catch it with. */
    drift: { rear: -0.009, carry: 0.045, lock: 0.02 },
    brakes: { force: 0.06, pedal: 0.03 },
  },
  /** Share of the points a run is paid in the open class, per point above five, and with another engine or other tyres: more car does not earn more. */
  pays: { point: 0.007, engine: 0.02, tyres: 0.01 },
} as const

const called = (car: string) => ({ hyper: 'hypercar', sedan: 'family saloon', pocket: 'pocket rocket' })[car] ?? car
/** Rims are only looks. Bought once, they fit every car with four wheels. The name is the car they come from. */
export const rimPrices: Readonly<Record<string, number>> = {
  sedan: 500, hatch: 500, crossover: 800, roadster: 800, pocket: 1000, truck: 1200, coupe: 1500, boxer: 1500,
  saloon: 1800, fastback: 2000, rotary: 2000, six: 2500, tourer: 2500, hyper: 3000,
}
/** And what they are painted in. Without a price it is not for sale: see `weekly`. */
export const rimCoats: Readonly<Record<string, { color: string; price?: number }>> = {
  black: { color: '#1b1b1f', price: 300 }, white: { color: '#f2f0ea', price: 300 }, bronze: { color: '#8a5a2b', price: 600 },
  gold: { color: '#d9a520', price: 600 }, red: { color: '#c8201c', price: 900 }, mint: { color: '#62d6b0', price: 900 },
  sunset: { color: '#ff5f4a' }, ice: { color: '#a9dcff' }, galaxy: { color: '#6a3df0' },
}

export type ItemType = 'car' | 'paint' | 'upgrade' | 'rims'
export interface Item {
  /** Never reused: it is what a wallet remembers. */
  id: string
  type: ItemType
  name: string
  /** Whole points. */
  price: number
  /** The car a paint or an upgrade belongs to. Without one it fits all of them. */
  car?: string
  /** Another item that has to be owned first: the second step of an upgrade needs the first. */
  after?: string
}
const paint = (id: string, price: number): Item => ({ id: `paint-${id}`, type: 'paint', name: id, price })
/** The nth point of a car: 6 is the first that costs anything. */
export const pointId = (car: string, n: number) => `point-${car}-${n}`
export const engineId = (car: string, from: string) => `engine-${car}-${from}`
export const tyresId = (car: string, kind: string) => `tyres-${car}-${kind}`
export const rimsId = (from: string) => `rims-${from}`
export const rimCoatId = (coat: string) => `rimcoat-${coat}`
/**
 * The shop. A good minute is worth 100 to 200 points and a slow one 10 to 30: the first paint is one
 * evening for anybody, all fifteen points of one car are a few hours of driving well.
 */
export const catalogue: readonly Item[] = [
  paint('tangerine', 400), paint('sky', 400), paint('sand', 400), paint('lilac', 400),
  paint('petrol', 900), paint('lime', 900), paint('burgundy', 900),
  paint('electric', 2500), paint('flamingo', 2500), paint('copper', 2500),
  ...workshop.cars.flatMap((car) => [
    ...workshop.price.map((price, i): Item => ({ id: pointId(car, workshop.free + i + 1), type: 'upgrade', name: 'one more point', price, car, ...(i && { after: pointId(car, workshop.free + i) }) })),
    ...Object.entries(workshop.engines).filter(([from]) => from !== car).map(([from, price]): Item => ({ id: engineId(car, from), type: 'upgrade', name: from === 'hyper' ? 'the W16' : `the engine of the ${from}`, price, car })),
    ...Object.entries(workshop.tyres).map(([kind, { price }]): Item => ({ id: tyresId(car, kind), type: 'upgrade', name: `${kind} tyres`, price, car })),
  ]),
  ...Object.entries(rimPrices).map(([from, price]): Item => ({ id: rimsId(from), type: 'rims', name: `the rims of the ${called(from)}`, price })),
  ...Object.entries(rimCoats).flatMap(([coat, { price }]): Item[] => price === undefined ? [] : [{ id: rimCoatId(coat), type: 'rims', name: `${coat} rims`, price }]),
]
export const itemById = (id: string) => catalogue.find((i) => i.id === id)
