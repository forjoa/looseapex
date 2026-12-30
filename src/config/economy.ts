/**
 * Everything that decides what driving is worth, in one place. Points are earned by the meter in
 * sim/meter.ts, in the browser and again on the server, so a change here is a change on both: raise
 * RATES with it, and runs driven on the old numbers are turned away from the leagues instead of
 * being paid differently in two places.
 */
export const RATES = 2

/** What a point was earned with. The order is the order they are listed in. */
export const EARNED = ['drift', 'pass', 'pace', 'clean', 'welcome'] as const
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
  /** Engines that fit another car, and what the swap costs. */
  engines: { boxer: 2500, rotary: 3500, fastback: 4500, six: 6000, saloon: 7500 } as Readonly<Record<string, number>>,
  /** What one point is worth: shares of the standard car's number, unless it says otherwise. */
  one: {
    power: { power: 0.045, force: 0.022 },
    speed: { drag: -0.05, gears: 0.014 },
    grip: { tyres: 0.011, corner: 0.02 },
    /** Lets go sooner, holds its speed better, and has more lock to catch it with. */
    drift: { rear: -0.009, carry: 0.045, lock: 0.02 },
    brakes: { force: 0.06, pedal: 0.03 },
  },
  /** Share of the points a run is paid in the open class, per point above five, and with another engine: more car does not earn more. */
  pays: { point: 0.007, engine: 0.02 },
} as const

export type ItemType = 'car' | 'paint' | 'upgrade'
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
    ...Object.entries(workshop.engines).filter(([from]) => from !== car).map(([from, price]): Item => ({ id: engineId(car, from), type: 'upgrade', name: `the engine of the ${from}`, price, car })),
  ]),
]
export const itemById = (id: string) => catalogue.find((i) => i.id === id)
