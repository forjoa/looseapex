import type RAPIER from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
import { rideHeight, type CarConfig, type Springs } from '../config/car.ts'
import { isLoose, surfaces, type SurfaceId } from '../config/surfaces.ts'
import type { Controls } from '../input/controls.ts'
import { Rider } from './rider.ts'
import { GROUP_CAR, GROUP_GROUND, groups, type Ground, type Pose, type Rapier } from './ground.ts'
import { tyre, type TyreAsk } from './tyres.ts'
import { approach, clamp, lerp, table } from './util.ts'
import { asin, atan2, cos, exp, pow, sin } from './dmath.ts'

const G = 9.81
/** Any stiffer and one step of 1/60 s overshoots. 1/s. */
const DAMPING_MOST = 12
const UP = new Vector3(0, 1, 0)
/**
 * Share of full revs to share of full power, the same shape for every engine. In the right gear
 * the average between two shifts is what the automatic gets, so neither is the faster choice.
 */
const TORQUE: [number, number][] = [[0, 0], [0.15, 0.1], [0.3, 0.3], [0.5, 0.64], [0.65, 0.88], [0.8, 1.04], [0.93, 1.08], [1, 1.02], [1.1, 0.9]]

export interface WheelState {
  contact: boolean
  surface: SurfaceId
  suspension: number
  /** Spring + damper force, N. Grip follows this. */
  load: number
  steer: number
  spin: number
  /** 0 rolling cleanly .. 1 fully sliding. Drives marks, particles and sound. */
  slip: number
  point: Vector3
  normal: Vector3
}

/**
 * Rapier's raycast vehicle plus a driver-facing drivetrain. Wheels: FL, FR, RL, RR.
 * All forces are applied inside step(), before world.step().
 */
export class Vehicle {
  readonly body: RAPIER.RigidBody
  readonly wheels: WheelState[]
  /** Smoothed steering in -1..1. */
  steer = 0
  /** Signed speed along the car's nose, m/s. */
  forwardSpeed = 0
  /** Signed speed to the car's left, m/s. */
  sideSpeed = 0
  yawRate = 0
  /** 1 and up; by hand also 0, neutral, and -1, reverse. */
  gear = 1
  /** The driver changes gear. */
  manual = false
  /** The limiter is cutting the engine right now. */
  limited = false
  /** Gear changes so far, up and down, for the sound. */
  shifts = 0
  rpm: number
  /** 0..1 engine load, for sound and camera. */
  load = 0
  grounded = 0
  /** Vertical impact speed absorbed this step, for thumps and shake. */
  impact = 0
  braking = false
  handbrake = false
  /** Slip angle, rad: positive when the car travels to its left. */
  slip = 0
  /** How hard the front tyres are ploughing, as a deceleration in g. */
  private plough = 0
  /** What the tyres take off the speed right now, N. */
  private scrub = 0
  /** Going sideways enough to call it a drift. For pictures, sound and points, never for the driving. */
  drifting = false
  /** Whoever sits on it, on two wheels. */
  readonly rider: Rider | null

  readonly position = new Vector3()
  readonly rotation = new Quaternion()
  readonly velocity = new Vector3()

  private controller: RAPIER.DynamicRayCastVehicleController
  private world: RAPIER.World
  private ground: Ground
  private shiftTimer = 0
  /** Front and back. */
  private springs: [Springs, Springs]
  private mounts: { x: number; y: number; z: number }[] = []
  private lastVerticalSpeed = 0
  private deep = false
  readonly forward = new Vector3()
  private left = new Vector3()
  private up = new Vector3()
  private tmp = new Vector3()
  private normal = new Vector3()
  private side = new Vector3()
  private ahead = new Vector3()
  private patch = new Vector3()
  private ask: TyreAsk = { along: 0, across: 0, angle: 0, limit: 0, side: 1, drive: 0, brake: 0, locked: false, stop: 0, slide: 1, peak: 0.1 }
  private force = { along: 0, across: 0, used: 0 }
  readonly cfg: CarConfig

  constructor(rapier: Rapier, world: RAPIER.World, ground: Ground, cfg: CarConfig, pose: Pose) {
    this.world = world
    this.ground = ground
    this.cfg = cfg
    this.rider = cfg.rider ? new Rider() : null
    this.rpm = cfg.drivetrain.idleRpm

    const { mass, halfExtents, centreOfMass, inertia } = cfg.body
    const vec = (v: readonly number[]) => ({ x: v[0], y: v[1], z: v[2] })
    const q = new Quaternion(0, sin(pose.yaw / 2), 0, cos(pose.yaw / 2))
    this.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setTranslation(pose.x, pose.y + this.rideHeight(), pose.z)
        .setRotation(q)
        .setAdditionalMassProperties(mass, vec(centreOfMass), vec(inertia), { x: 0, y: 0, z: 0, w: 1 })
        .setCcdEnabled(true)
        .setCanSleep(false),
    )
    world.createCollider(
      rapier.ColliderDesc.roundCuboid(halfExtents[0] - 0.12, halfExtents[1] - 0.12, halfExtents[2] - 0.12, 0.12)
        .setTranslation(0, 0.08, 0)
        .setDensity(0)
        .setFriction(0.25)
        .setRestitution(0.1)
        .setCollisionGroups(groups(GROUP_CAR, 0xffff)),
      this.body,
    )

    const { radius, halfTrack, frontZ, rearZ, mountY } = cfg.wheels
    const { restLength, maxForce } = cfg.suspension
    this.springs = [cfg.suspension, cfg.rearSuspension ?? cfg.suspension]
    this.controller = world.createVehicleController(this.body)
    this.controller.indexUpAxis = 1
    this.controller.setIndexForwardAxis = 2
    for (let i = 0; i < 4; i++) {
      const x = i % 2 === 0 ? halfTrack : -halfTrack
      const z = i < 2 ? frontZ : rearZ
      this.mounts.push({ x, y: mountY, z })
      this.controller.addWheel(this.mounts[i], { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, this.springs[i >> 1].restLength, radius)
      this.controller.setWheelMaxSuspensionTravel(i, this.springs[i >> 1].travel)
      this.controller.setWheelMaxSuspensionForce(i, maxForce)
      // It only holds the car up: grip is in tyres.ts.
      this.controller.setWheelFrictionSlip(i, 0)
      this.controller.setWheelSideFrictionStiffness(i, 0)
    }
    this.wheels = Array.from({ length: 4 }, () => ({
      contact: false,
      surface: 'asphalt' as SurfaceId,
      suspension: restLength,
      load: 0,
      steer: 0,
      spin: 0,
      slip: 0,
      point: new Vector3(),
      normal: new Vector3(0, 1, 0),
    }))
    this.readBody()
  }

  /** Height of the body origin above flat ground at rest. */
  rideHeight(): number {
    return rideHeight(this.cfg)
  }

  private mu(id: SurfaceId) {
    const s = surfaces[id]
    return s.offroad ? s.grip * this.cfg.tyres.offroad.grip : s.grip
  }

  private rolling(id: SurfaceId) {
    const s = surfaces[id]
    return s.offroad ? s.rolling * this.cfg.tyres.offroad.rolling : s.rolling
  }

  dispose() {
    this.world.removeVehicleController(this.controller)
    this.world.removeRigidBody(this.body)
  }

  step(controls: Controls, dt: number) {
    const { cfg, controller, wheels } = this
    this.readBody()
    const vf = this.forwardSpeed
    const speed = Math.abs(vf)

    this.smoothSteering(controls, dt)
    const steer = controls.digital ? Math.sign(this.steer) * pow(Math.abs(this.steer), cfg.steering.keyCurve) : this.steer
    let lock = table(cfg.steering.lock, speed)
    // Into a slide the wheels may go as far as the slide and a bit past it, or there is no catching
    // it. Only the range grows: with the hand still, the wheels stay where they are.
    if (!cfg.rider && steer * this.slip > 0) lock = Math.max(lock, Math.min(Math.abs(this.slip) + cfg.steering.counter, 0.95) * Math.min(1, Math.abs(this.slip) * 4))
    let steerAngle = steer * lock

    // Brake pedal doubles as reverse once stopped; throttle brakes a reversing car.
    let throttle = controls.throttle
    let brake = controls.brake
    let reverse = 0
    if (this.manual) {
      // By hand the pedals are only pedals: backwards is a gear.
      if (this.gear < 0) [reverse, throttle] = [throttle, 0]
    } else if (brake > 0 && throttle === 0 && vf < 0.8) {
      reverse = brake
      brake = 0
    } else if (throttle > 0 && vf < -1) {
      brake = throttle
      throttle = 0
    }
    this.braking = brake > 0.05

    let grip = 0
    for (const w of wheels) grip += this.mu(w.surface) / 4
    const { rider } = this
    let handbrake = controls.handbrake
    if (rider) {
      steerAngle = this.ride(rider, controls, steer, throttle, brake, steerAngle, grip, dt)
      // On one wheel the lever is what holds it there, not a brake.
      if (rider.wheelie) handbrake = false
    }
    this.handbrake = handbrake
    const wheelAngle = clamp(steerAngle, -0.95, 0.95)
    // Past the point of balance the gas is shut, whatever the hand does.
    const engineForce = this.engine(rider?.dropping ? 0 : throttle, reverse, dt)

    for (let i = 0; i < 4; i++) {
      const w = wheels[i]
      const s = surfaces[w.surface]
      controller.setWheelSteering(i, i < 2 ? wheelAngle : 0)

      // Loose surfaces are not smooth: nudge the mount with a fixed pattern of the ground.
      const rough = s.roughness * sin(w.point.x * 2.3 + w.point.z * 0.9) * sin(w.point.z * 2.1 - w.point.x * 0.7)
      const mount = this.mounts[i]
      mount.y = cfg.wheels.mountY + rough
      controller.setWheelChassisConnectionPointCs(i, mount)

      // Two-stage damping and a progressive bump stop. The rebound takes the stop into account:
      // a spring that suddenly pushes six times as hard would throw the car back into the air.
      const spring = this.springs[i >> 1]
      const used = this.used(i)
      const over = Math.max(0, used - 0.6) / 0.4
      const stage = 1 + spring.firm * used * used
      controller.setWheelSuspensionStiffness(i, spring.stiffness * (1 + spring.bumpStop * over * over))
      controller.setWheelSuspensionCompression(i, Math.min(DAMPING_MOST, spring.compression * stage))
      controller.setWheelSuspensionRelaxation(i, Math.min(DAMPING_MOST, spring.rebound * stage * (1 + 1.6 * over)))
    }

    controller.updateVehicle(dt, undefined, groups(GROUP_CAR, GROUP_GROUND))
    this.readWheels()
    this.applyTyres(engineForce, throttle, reverse, brake, handbrake, wheelAngle, dt)
    this.applyAntiRoll(dt)
    this.applyResistance(dt)
    this.applyHelp(throttle, brake, grip, dt)
  }

  /**
   * Rapier holds the car up; the grip is ours. Each tyre looks at how its own patch moves over the
   * ground and pushes back (tyres.ts). Turning, sliding and coming back all follow from these
   * four forces: no torque anywhere knows which way the driver wants to go.
   */
  private applyTyres(engine: number, throttle: number, reverse: number, brake: number, handbrake: boolean, wheelAngle: number, dt: number) {
    const { cfg, wheels, body, ask, force, patch, ahead, side, rider } = this
    const { drivetrain: d, tyres, help } = cfg
    // Suspension has pushed since the last reading.
    const v = body.linvel()
    const spin = body.angvel()
    const com = body.worldCom()
    this.plough = this.scrub = 0
    const going = Math.max(this.velocity.length(), 1)
    const loose = clamp((Math.abs(this.slip) - help.cornerFrom) / (help.cornerTo - help.cornerFrom), 0, 1)
    for (let i = 0; i < 4; i++) {
      const w = wheels[i]
      if (!w.contact) {
        w.slip = 0
        continue
      }
      const front = i < 2
      const s = surfaces[w.surface]
      let grip = this.mu(w.surface) * (front ? tyres.gripFront : tyres.gripRear)
      if (rider) {
        const over = Math.abs(rider.lean) / cfg.leans!
        // Loose ground: a leaning bike digs itself a rut that holds it, and the back steps out under power.
        if (isLoose(s)) grip *= (1 + cfg.rider!.rut * over) * (front ? 1 : 1 - cfg.rider!.slide * throttle * over)
        const bank = w.normal.dot(this.left) * Math.sign(rider.lean)
        grip *= 1 + clamp(bank * cfg.rider!.bank, 0, 0.25) * over
      }
      const limit = grip * w.load

      // The wheel's own axes, flat on the ground under it.
      const angle = front ? wheelAngle : 0
      ahead.copy(this.forward).multiplyScalar(cos(angle)).addScaledVector(this.left, sin(angle))
      ahead.addScaledVector(w.normal, -ahead.dot(w.normal)).normalize()
      side.crossVectors(w.normal, ahead)
      const [rx, ry, rz] = [w.point.x - com.x, w.point.y - com.y, w.point.z - com.z]
      patch.set(v.x + spin.y * rz - spin.z * ry, v.y + spin.z * rx - spin.x * rz, v.z + spin.x * ry - spin.y * rx)

      ask.along = patch.dot(ahead)
      ask.across = patch.dot(side)
      ask.angle = atan2(Math.abs(ask.across), Math.max(Math.abs(ask.along), 2.5))
      ask.limit = limit
      ask.side = 1 + help.corner * (isLoose(s) ? help.cornerLoose : 1) * (front ? 1 : 1 - loose * help.cornerLost)
      ask.peak = s.peak * tyres.peak
      ask.stop = (Math.min(w.load / G, cfg.body.mass / 2) * 0.55) / dt
      ask.locked = handbrake && !front
      const share = (front ? d.frontShare : 1 - d.frontShare) / 2
      ask.drive = clamp(engine * share, -limit * help.traction, limit * help.traction)
      const brakeShare = (front ? d.brakeFront : 1 - d.brakeFront) / 2
      ask.brake = Math.min(brake * d.brakeForce * brakeShare, limit * help.pedal)
      if (throttle === 0 && reverse === 0) ask.brake += (cfg.body.mass * d.engineBraking) / 4
      if (brake > 0) ask.drive = 0
      ask.slide = s.slide
      if (ask.locked) ask.slide *= tyres.drag
      else if (!front) ask.slide *= tyres.tail - tyres.spin * throttle
      tyre(ask, force)
      // Turned far past its best the front only ploughs, and that costs speed: see applyHelp.
      if (front && !rider) this.plough += (1 - loose * help.ploughFree) * clamp((ask.angle / ask.peak - help.ploughFrom) / help.ploughOver, 0, 1) * (w.load / (cfg.body.mass * G)) * grip

      // Along the ground at the patch, across a little higher: that is how much of it rolls the body.
      const [fx, fy] = [force.along * dt, force.across * dt]
      if (ask.locked || !ask.brake) {
        const along = ask.locked ? force.along : 0
        this.scrub -= (along * ahead.dot(this.velocity) + force.across * side.dot(this.velocity)) / going
      }
      body.applyImpulseAtPoint({ x: ahead.x * fx, y: ahead.y * fx, z: ahead.z * fx }, w.point, false)
      const arm = -(rx * this.up.x + ry * this.up.y + rz * this.up.z) * (1 - cfg.suspension.rollInfluence)
      body.applyImpulseAtPoint(
        { x: side.x * fy, y: side.y * fy, z: side.z * fy },
        { x: w.point.x + this.up.x * arm, y: w.point.y + this.up.y * arm, z: w.point.z + this.up.z * arm },
        false,
      )

      // For marks, dust and sound: how fast rubber moves over the ground, past what it does while it grips.
      const pace = Math.sqrt(ask.along * ask.along + ask.across * ask.across)
      const sideways = Math.max(0, Math.abs(ask.across) - pace * ask.peak * 0.8) / 4
      const scratching = ask.drive > limit * 0.85 || force.used > 1.15 ? 0.3 * clamp(throttle * (1.4 - pace / 14), 0, 1) : 0
      w.slip = clamp(Math.max(sideways, scratching, ask.locked && pace > 3 ? 0.8 : 0), 0, 1)
    }
    // Rubber twisting on the spot: a turn that nothing feeds dies out, a wild one sooner. It only
    // ever slows a rotation, so it cannot steer: the way back is up to the driver.
    const rate = this.yawRate
    const out = rate * this.slip < 0 ? Math.max(0, Math.abs(this.slip) - help.deep) * help.deepCalm : 0
    const damp = Math.min(help.calm + help.steady * clamp((this.velocity.length() - 12) / 20, 0, 1.5) + rate * rate * help.whirl + out, 20)
    const calm = -rate * damp * cfg.body.inertia[1] * (this.grounded / 4) * dt
    body.applyTorqueImpulse({ x: this.up.x * calm, y: this.up.y * calm, z: this.up.z * calm }, false)
  }

  /** Hands the state of the bike to its rider and returns the angle of the front wheel. */
  private ride(rider: Rider, controls: Controls, steer: number, throttle: number, brake: number, bars: number, grip: number, dt: number): number {
    const { cfg, wheels, forward, velocity, position, body } = this
    const spin = this.tmp.copy(body.angvel())
    // Nose up is a turn to the right about the axle.
    const pitchRate = -spin.dot(this.left)
    const front = wheels[0].contact || wheels[1].contact
    const rear = wheels[2].contact || wheels[3].contact
    const pitch = asin(clamp(forward.y, -1, 1))
    const n = this.normal.set(0, 0, 0)
    for (const w of wheels) if (w.contact) n.add(w.normal)
    const flat = Math.sqrt(velocity.x * velocity.x + velocity.z * velocity.z)
    let yaw = flat > 3 ? atan2(forward.x, forward.z) - atan2(velocity.x, velocity.z) : 0
    if (yaw > Math.PI) yaw -= 2 * Math.PI
    if (yaw < -Math.PI) yaw += 2 * Math.PI
    let [landing, slope] = [0, 0]
    if (!front && !rear && flat > 3) {
      // Look down: when does the ground come, and how steep is it there?
      const { ground } = this
      const clear = Math.max(0, position.y - this.rideHeight() - ground.heightAt(position.x, position.z))
      landing = (velocity.y + Math.sqrt(velocity.y * velocity.y + 2 * G * clear)) / G
      const [x, z] = [position.x + velocity.x * landing, position.z + velocity.z * landing]
      const [dx, dz] = [velocity.x / flat, velocity.z / flat]
      slope = atan2(ground.heightAt(x + dx, z + dz) - ground.heightAt(x - dx, z - dz), 2)
      landing = Math.min(landing, 3)
    }
    const loose = isLoose(surfaces[wheels[0].surface])
    rider.update(cfg.rider!, cfg.leans!, {
      steer, hand: controls.steer, throttle, brake, handbrake: controls.handbrake, speed: this.forwardSpeed, wheelbase: cfg.wheels.frontZ - cfg.wheels.rearZ, bars,
      grip: grip * Math.min(cfg.tyres.gripFront, cfg.tyres.gripRear) * (loose ? 1 + cfg.rider!.rut * 0.7 : 1), loose, front, rear, pitch, pitchRate,
      attitude: front || rear ? asin(clamp(forward.dot(n.normalize()), -1, 1)) : pitch,
      yaw, yawRate: this.yawRate, drifting: this.drifting, landing, slope,
    }, dt)
    if (rider.landed > 0) {
      const lost = 1 - rider.landed * cfg.rider!.landing.cost
      body.setLinvel({ x: velocity.x * lost, y: velocity.y, z: velocity.z * lost }, true)
    }
    const [ix, iy] = cfg.body.inertia
    const [p, t] = [-rider.pitchAccel * ix * dt, rider.yawAccel * iy * dt]
    const { left } = this
    body.applyTorqueImpulse({ x: left.x * p, y: left.y * p + t, z: left.z * p }, false)
    return rider.wheelAngle
  }

  private applyHelp(throttle: number, brake: number, grip: number, dt: number) {
    const { body, up, velocity } = this
    const { help } = this.cfg
    const [ix, , iz] = this.cfg.body.inertia

    // The pedal always feels decisive, even on snow, and a ploughing front costs speed. Both straight
    // against the way it is going: neither turns the car.
    const speed = velocity.length()
    const pull = brake * help.brake * grip * (this.grounded / 4) + this.plough * help.plough * clamp((speed - 6) / 6, 0, 1)
    if (pull > 0 && this.grounded > 0 && speed > 0.5) {
      const dv = Math.min(pull * G * dt, speed)
      const k = (-dv * this.cfg.body.mass) / speed
      body.applyImpulse({ x: velocity.x * k, y: velocity.y * k, z: velocity.z * k }, false)
    }

    // On the gas a slide keeps part of the speed that it would scrub off. Straight along the way the
    // car is going, and never more than the tyres have just taken: it neither steers nor speeds up.
    if (!this.rider && brake === 0 && this.scrub > 0 && speed > 3) {
      const share = help.carry * (this.handbrake ? help.carryLever : 1) * throttle * clamp((Math.abs(this.slip) - help.carryAngle) / 0.15, 0, 1) * clamp((speed - lerp(help.carryLoose, help.carryFrom, clamp((grip - 0.86) / 0.3, 0, 1))) / help.carryOver, 0, 1) * clamp((help.carryNone - speed) / (help.carryNone - help.carryFade), 0, 1)
      const k = (this.scrub * share * dt) / speed
      body.applyImpulse({ x: velocity.x * k, y: 0, z: velocity.z * k }, false)
    }

    // Two wheels: a rider holds the bike square to the ground under it.
    const { balance } = this.cfg
    if (balance && this.grounded > 0) {
      const n = this.normal.set(0, 0, 0)
      for (const w of this.wheels) if (w.contact) n.add(w.normal)
      n.normalize()
      const { forward } = this
      const w = body.angvel()
      const lean = this.tmp.crossVectors(up, n).dot(forward)
      const spin = w.x * forward.x + w.y * forward.y + w.z * forward.z
      const t = (lean * balance - spin * 2 * Math.sqrt(balance)) * iz * dt
      body.applyTorqueImpulse({ x: forward.x * t, y: forward.y * t, z: forward.z * t }, false)
    }

    // The rider sees to pitch and yaw; what is left is to stay the right way up.
    if (this.rider && this.grounded === 0) {
      const { forward } = this
      const w = body.angvel()
      const over = this.tmp.crossVectors(up, UP).dot(forward)
      const t = (over * help.airUpright * 3 - (w.x * forward.x + w.y * forward.y + w.z * forward.z) * help.airDamping * 2) * iz * dt
      body.applyTorqueImpulse({ x: forward.x * t, y: forward.y * t, z: forward.z * t }, false)
      return
    }

    // In the air: bleed spin and ease the car upright so jumps land on the wheels.
    if (this.grounded === 0) {
      const w = body.angvel()
      const axis = this.tmp.crossVectors(up, UP)
      const i = (ix + iz) / 2
      body.applyTorqueImpulse(
        {
          x: (axis.x * help.airUpright - w.x * help.airDamping) * i * dt,
          y: -w.y * help.airDamping * 0.5 * i * dt,
          z: (axis.z * help.airUpright - w.z * help.airDamping) * i * dt,
        },
        false,
      )
    }
  }

  private smoothSteering(controls: Controls, dt: number) {
    const s = this.cfg.steering
    const target = clamp(controls.steer, -1, 1)
    if (!controls.digital) {
      // Analogue sticks are already a ramp; only take the edge off.
      this.steer = approach(this.steer, target, 12 * dt)
      return
    }
    const releasing = target === 0 || Math.sign(target) !== Math.sign(this.steer)
    const slow = 1 - s.rateSpeedLoss * clamp(Math.abs(this.forwardSpeed) / 45, 0, 1)
    this.steer = approach(this.steer, target, (releasing ? s.rateOut : s.rateIn) * slow * dt)
  }

  /** Returns total drive force and runs the gearbox that sound and shifts are built on. */
  private engine(throttle: number, reverse: number, dt: number): number {
    const d = this.cfg.drivetrain
    const speed = Math.abs(this.forwardSpeed)
    this.shiftTimer = Math.max(0, this.shiftTimer - dt)
    if (this.manual) return this.byHand(throttle, reverse, speed, dt)

    const top = d.gears[this.gear - 1]
    const below = this.gear > 1 ? d.gears[this.gear - 2] : 0
    if (this.shiftTimer === 0) {
      if (speed > top * 0.97 && this.gear < d.gears.length) {
        this.gear++
        this.shifts++
        this.shiftTimer = 0.16
      } else if (speed < below * 0.72 && this.gear > 1) {
        this.gear--
        this.shifts++
        this.shiftTimer = 0.1
      }
    }
    // Below clutch speed the revs follow the pedal instead of the wheels.
    const wheelRpm = (speed / d.gears[this.gear - 1]) * d.maxRpm
    const clutch = d.idleRpm + Math.max(throttle, reverse) * 2100
    const airborne = this.grounded === 0 && throttle > 0 ? 1500 : 0
    const target = clamp(Math.max(wheelRpm, clutch) + airborne, d.idleRpm, d.maxRpm)
    this.rpm = lerp(this.rpm, target, 1 - exp(-14 * dt))
    this.load = lerp(this.load, Math.max(throttle, reverse) * (this.shiftTimer > 0 ? 0.2 : 1), 1 - exp(-18 * dt))

    if (reverse > 0) return this.forwardSpeed < -d.reverseTopSpeed ? 0 : -reverse * d.reverseForce
    if (throttle === 0) return 0
    const breath = d.breath ? table(d.breath, target / d.maxRpm) : 1
    return throttle * Math.min(d.maxForce, d.power / Math.max(speed, 1)) * (this.shiftTimer > 0 ? 0.55 : 1) * breath
  }

  /** One gear up or down. A box that would break the engine or the teeth says no. */
  shift(by: 1 | -1): boolean {
    const d = this.cfg.drivetrain
    const to = this.gear + by
    if (!this.manual || to < -1 || to > d.gears.length) return false
    if (to === -1 && this.forwardSpeed > 2) return false
    if (this.gear === -1 && this.forwardSpeed < -2) return false
    if (to > 0 && by < 0 && Math.abs(this.forwardSpeed) > d.gears[to - 1] * 1.06) return false
    this.gear = to
    this.shifts++
    this.shiftTimer = d.shift[by > 0 ? 0 : 1]
    return true
  }

  /** Hands the gears to the driver, in the one that suits the speed. */
  byHands() {
    const { gears } = this.cfg.drivetrain
    this.manual = true
    this.gear = 1
    while (this.gear < gears.length && this.forwardSpeed > gears[this.gear - 1] * 0.85) this.gear++
  }

  /** The engine with the driver's own gears: how hard it pulls depends on its revs. */
  private byHand(throttle: number, reverse: number, speed: number, dt: number): number {
    const d = this.cfg.drivetrain
    const gas = Math.max(throttle, reverse)
    const top = this.gear > 0 ? d.gears[this.gear - 1] : this.gear < 0 ? d.gears[0] : 0
    const idle = d.idleRpm / d.maxRpm
    const cut = this.shiftTimer > 0
    // A wheel in the air has nothing to push against.
    const wheels = top ? speed / top + (this.grounded === 0 ? gas * 0.2 : 0) : 0
    // Pulling away the clutch slips, and in a high gear there is nothing to slip it with.
    const slipping = this.gear && Math.abs(this.gear) <= 2 ? idle + gas * 0.28 : idle
    const free = idle + gas * (1.02 - idle)
    const revs = top ? Math.max(wheels, slipping) : free
    // The limiter lets go a little below where it cuts, so it stutters.
    this.limited = gas > 0 && (this.limited ? revs > 0.99 : revs >= 1)
    const target = clamp(revs - (this.limited ? 0.04 : 0), idle, 1.06) * d.maxRpm
    this.rpm = lerp(this.rpm, target, 1 - exp(-(top ? 22 : 7) * dt))
    this.load = lerp(this.load, cut || this.limited ? 0 : gas, 1 - exp(-26 * dt))
    if (!top || cut || this.limited) return 0
    if (reverse > 0) return this.forwardSpeed < -d.reverseTopSpeed ? 0 : -reverse * d.reverseForce
    if (gas === 0) {
      // Short gears hold the car back more than long ones.
      const drag = this.cfg.body.mass * d.engineBraking * wheels * (d.gears[2] / top) * 1.3
      return this.forwardSpeed > 1 ? -Math.min(drag, d.maxForce * 0.4) : 0
    }
    const pull = (d.power * table(TORQUE, revs)) / (revs * top)
    // Too slow for the gear: it bogs down.
    const bog = this.gear > 1 ? clamp(wheels / (idle * 1.6), 0.18, 1) : 1
    return throttle * Math.min(d.maxForce, pull) * bog * (d.breath ? table(d.breath, revs) : 1)
  }

  private readBody() {
    const { body, rotation } = this
    this.position.copy(body.translation())
    rotation.copy(body.rotation())
    this.velocity.copy(body.linvel())
    this.forward.set(0, 0, 1).applyQuaternion(rotation)
    this.left.set(1, 0, 0).applyQuaternion(rotation)
    this.up.set(0, 1, 0).applyQuaternion(rotation)
    this.forwardSpeed = this.velocity.dot(this.forward)
    this.sideSpeed = this.velocity.dot(this.left)
    this.yawRate = this.tmp.copy(body.angvel()).dot(this.up)
    const speed = Math.sqrt(this.forwardSpeed * this.forwardSpeed + this.sideSpeed * this.sideSpeed)
    this.slip = speed > 2 && this.forwardSpeed > 1 ? atan2(this.sideSpeed, this.forwardSpeed) : 0
    this.drifting = Math.abs(this.slip) > (this.drifting ? 0.13 : 0.24) && speed > 4.5
  }

  private readWheels() {
    const { controller, wheels } = this
    const was = this.grounded
    this.grounded = 0
    for (let i = 0; i < 4; i++) {
      const w = wheels[i]
      w.contact = controller.wheelIsInContact(i)
      w.suspension = controller.wheelSuspensionLength(i) ?? this.cfg.suspension.restLength
      w.load = controller.wheelSuspensionForce(i) ?? 0
      w.steer = controller.wheelSteering(i) ?? 0
      w.spin = controller.wheelRotation(i) ?? 0
      if (w.contact) {
        this.grounded++
        controller.wheelContactPoint(i, w.point)
        controller.wheelContactNormal(i, w.normal)
        w.surface = this.ground.surfaceAt(w.point.x, w.point.z)
      }
    }
    this.impact = was < 2 && this.grounded >= 2 ? Math.max(0, -this.lastVerticalSpeed) : 0
    // Reaching the stops is a thud of its own, once.
    const deep = Math.max(this.used(0), this.used(1), this.used(2), this.used(3)) > 0.9
    if (deep && !this.deep) this.impact = Math.max(this.impact, 2.5)
    this.deep = deep
    this.lastVerticalSpeed = this.velocity.y
  }

  /** 0 hanging .. 1 out of travel. */
  private used(i: number) {
    const { restLength, travel } = this.springs[i >> 1]
    return clamp((restLength - this.wheels[i].suspension) / travel, 0, 1)
  }

  /**
   * A bar per axle, as a torque that levels the body. It needs both wheels on the ground: with
   * one in the air it would lift the other side as well, and one wheel over a rock would
   * throw the whole car.
   */
  private applyAntiRoll(dt: number) {
    const { antiRoll } = this.cfg.suspension
    if (!antiRoll) return
    const { mass } = this.cfg.body
    let difference = 0
    for (let i = 0; i < 4; i += 2) {
      const [l, r] = [this.wheels[i], this.wheels[i + 1]]
      if (l.contact && r.contact) difference += clamp(r.suspension - l.suspension, -0.16, 0.16)
    }
    // Left side lower: turn the body about its nose until it is level.
    const t = difference * antiRoll * mass * this.cfg.wheels.halfTrack * dt
    this.body.applyTorqueImpulse({ x: this.forward.x * t, y: this.forward.y * t, z: this.forward.z * t }, false)
  }

  /** Rolling resistance per contact patch (so one wheel in the dirt pulls the car) and air drag. */
  private applyResistance(dt: number) {
    const v = this.velocity
    const speed = v.length()
    if (speed < 0.3) return
    const roll = clamp(speed / 3, 0, 1)
    for (const w of this.wheels) {
      if (!w.contact) continue
      const f = (-this.rolling(w.surface) * w.load * dt * roll) / speed
      this.body.applyImpulseAtPoint({ x: v.x * f, y: v.y * f, z: v.z * f }, w.point, false)
    }
    const drag = -this.cfg.drivetrain.drag * speed * dt
    this.body.applyImpulse({ x: v.x * drag, y: v.y * drag, z: v.z * drag }, false)
  }
}
