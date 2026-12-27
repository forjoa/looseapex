import type { Run } from '../sim/run.ts'
import { formatScore, formatTime } from '../ui/hud.ts'

export const WIDTH = 1080
export const HEIGHT = 1920
/** The card says where to play. Never the address of whoever happens to be exporting. */
const PLAY = 'forjoa.github.io/looseapex'

const PAPER = '#fff6e6'
const INK = '#231f2b'
const PAINT = '#ff5a24'
const AMBER = '#ffb14a'
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
/** Reels, TikTok and Shorts put their own things on the top, the bottom and the right hand edge. */
const LEFT = 64
const TOP = 250
const RIGHT = WIDTH - 64

export interface Labels {
  /** What was driven. */
  mode: string
  car: string
  /** Time or points, or null where nothing is counted. */
  result: string | null
  /** Where it stands on the board, if it does. */
  rank: string | null
  /** The last word. */
  dare: string
}

type Pen = CanvasRenderingContext2D

/** Digits all as wide as a zero: a clock must not wobble. Returns the width. */
function figures(pen: Pen, text: string, x: number, y: number, right = false) {
  const digit = pen.measureText('0').width
  const widths = [...text].map((c) => (/\d/.test(c) ? digit : pen.measureText(c).width))
  const total = widths.reduce((a, b) => a + b, 0)
  let at = right ? x - total : x
  pen.textAlign = 'left'
  for (const [i, c] of [...text].entries()) {
    pen.fillText(c, at + (widths[i] - pen.measureText(c).width) / 2, y)
    at += widths[i]
  }
  return total
}

const big = (px: number) => `italic 900 ${px}px ${FONT}`
const small = (px: number) => `700 ${px}px ${FONT}`

/** As large as fits. */
function fit(pen: Pen, text: string, font: (px: number) => string, px: number, width: number) {
  pen.font = font(px)
  const w = pen.measureText(text).width
  if (w > width) pen.font = font(Math.floor((px * width) / w))
}

/** What the driver needs and a viewer understands: where, how fast, and how it is going. `bare`: only whose picture it is, for a camera that is not the driver's. */
export function drawHud(pen: Pen, run: Run, labels: Labels, bare = false) {
  pen.save()
  pen.shadowColor = 'rgb(35 31 43 / 0.6)'
  pen.shadowBlur = 18
  pen.shadowOffsetY = 2
  pen.fillStyle = PAPER
  pen.textBaseline = 'alphabetic'
  if (!bare) numbers(pen, run, labels)
  pen.font = big(40)
  pen.globalAlpha = 0.85
  pen.textAlign = 'left'
  pen.fillText('looseapex', LEFT, HEIGHT - 360)
  pen.restore()
}

function numbers(pen: Pen, run: Run, labels: Labels) {
  pen.textAlign = 'left'
  fit(pen, labels.mode, small, 38, 560)
  pen.fillText(labels.mode, LEFT, TOP)
  pen.font = big(104)
  if (!run.terrain || run.drift) {
    const [points, multiplier] = run.terrain ? [run.drift!.points, run.drift!.chain > 0 ? run.drift!.multiplier : 1] : [run.points, run.multiplier]
    const w = figures(pen, formatScore(points), LEFT, TOP + 104)
    if (multiplier > 1) {
      pen.fillStyle = AMBER
      pen.font = big(60)
      pen.fillText(`x${multiplier}`, LEFT + w + 22, TOP + 72)
      pen.fillStyle = PAPER
    }
  } else if (!run.cruise) figures(pen, formatTime(run.clock), LEFT, TOP + 104)
  const v = run.vehicle
  pen.font = big(104)
  figures(pen, String(Math.round(Math.hypot(v.forwardSpeed, v.sideSpeed) * 3.6)), RIGHT, TOP + 104, true)
  pen.font = small(38)
  pen.textAlign = 'right'
  pen.fillText('km/h', RIGHT, TOP)
}

/** `t`: 0 as it comes up .. 1. The run is over by then: it covers nothing anyone wanted to see. */
export function drawCard(pen: Pen, labels: Labels, t: number) {
  const ease = 1 - (1 - Math.min(1, t)) ** 3
  pen.save()
  pen.globalAlpha = ease
  pen.fillStyle = 'rgb(35 31 43 / 0.72)'
  pen.fillRect(0, 0, WIDTH, HEIGHT)
  pen.translate(0, (1 - ease) * 60)
  pen.textAlign = 'center'
  pen.textBaseline = 'alphabetic'
  const x = WIDTH / 2
  const width = WIDTH - 200
  let y = 700
  pen.fillStyle = PAPER
  fit(pen, labels.mode, small, 54, width)
  pen.fillText(labels.mode, x, y)
  if (labels.result) {
    y += 200
    fit(pen, labels.result, big, 220, width)
    pen.fillText(labels.result, x, y)
  }
  y += 90
  pen.font = small(46)
  pen.fillText(labels.car, x, y)
  if (labels.rank) {
    y += 76
    pen.fillStyle = AMBER
    pen.fillText(labels.rank, x, y)
  }
  y += 170
  pen.fillStyle = PAPER
  fit(pen, labels.dare, big, 84, width)
  pen.fillText(labels.dare, x, y)
  y += 70
  pen.fillStyle = PAINT
  pen.beginPath()
  pen.roundRect(x - 400, y, 800, 116, 30)
  pen.fill()
  pen.fillStyle = INK
  fit(pen, PLAY, small, 50, 730)
  pen.fillText(PLAY, x, y + 76)
  pen.restore()
}
