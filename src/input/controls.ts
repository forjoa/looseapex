/** One frame of driver intent, whatever device it came from. */
export interface Controls {
  /** -1 right .. +1 left. */
  steer: number
  throttle: number
  brake: number
  handbrake: boolean
  /** True when steer comes from keys and needs smoothing into an analogue ramp. */
  digital: boolean
}

export const neutral = (): Controls => ({ steer: 0, throttle: 0, brake: 0, handbrake: false, digital: true })
