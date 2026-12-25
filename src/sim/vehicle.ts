import type RAPIER from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
import { rideHeight, type CarConfig, type Springs } from '../config/car.ts'
import { surfaces, type SurfaceId } from '../config/surfaces.ts'
import type { Controls } from '../input/controls.ts'
import { Arcade } from './arcade.ts'
import { Rider } from './rider.ts'
import { GROUP_CAR, GROUP_GROUND, groups, type Ground, type Pose, type Rapier } from './ground.ts'
import { approach, clamp, lerp, table } from './util.ts'
import { asin, atan2, cos, exp, pow, sin } from './dmath.ts'

const G = 9.81
/** Any stiffer and one step of 1/60 s overshoots. 1/s. */
const DAMPING_MOST = 12
const UP = new Vector3(0, 1, 0)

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
  gear = 1
  rpm: number
  /** 0..1 engine load, for sound and camera. */
  load = 0
  grounded = 0
  /** Vertical impact speed absorbed this step, for thumps and shake. */
  impact = 0
  braking = false
  handbrake = false
  readonly arcade = new Arcade()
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
  private forward = new Vector3()
  private left = new Vector3()
  private up = new Vector3()
  private tmp = new Vector3()
  private normal = new Vector3()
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
    let steerAngle = steer * table(cfg.steering.lock, speed)

    // Brake pedal doubles as reverse once stopped; throttle brakes a reversing car.
    let throttle = controls.throttle
    let brake = controls.brake
    let reverse = 0
    if (brake > 0 && throttle === 0 && vf < 0.8) {
      reverse = brake
      brake = 0
    } else if (throttle > 0 && vf < -1) {
      brake = throttle
      throttle = 0
    }
    this.braking = brake > 0.05

    let grip = 0
    let driftAngle = 0
    let dragBias = 0
    let soft = 0
    for (const [i, w] of wheels.entries()) {
      if (w.contact) dragBias += (this.rolling(w.surface) / 2) * (i % 2 === 0 ? 1 : -1)
      grip += this.mu(w.surface) / 4
      driftAngle += surfaces[w.surface].driftAngle / 4
      soft += surfaces[w.surface].rolling / 4
    }
    const a = cfg.arcade
    const arcade = this.arcade
    const { rider } = this
    let handbrake = controls.handbrake
    if (rider) {
      steerAngle = this.ride(rider, controls, steer, throttle, brake, steerAngle, grip, dt)
      // On one wheel the lever is what holds it there, not a brake.
      if (rider.wheelie) handbrake = false
    }
    this.handbrake = handbrake
    arcade.update(
      a,
      {
        steer,
        throttle,
        brake,
        handbrake,
        forwardSpeed: vf,
        sideSpeed: this.sideSpeed,
        yawRate: this.yawRate,
        wheelAngle: steerAngle,
        wheelbase: cfg.wheels.frontZ - cfg.wheels.rearZ,
        grip,
        driftAngle,
        soft,
        dragBias,
        contact: this.grounded / 4,
      },
      atan2(this.velocity.x, this.velocity.z),
      dt,
    )
    const drift = arcade.drift
    const wheelAngle = clamp(steerAngle + arcade.counterSteer, -0.62, 0.62)
    // Past the point of balance the gas is shut, whatever the hand does.
    const engineForce = this.engine(rider?.dropping ? 0 : throttle, reverse, dt) * lerp(1, a.drift.throttleBoost, drift)

    for (let i = 0; i < 4; i++) {
      const w = wheels[i]
      const front = i < 2
      const s = surfaces[w.surface]

      let grip = this.mu(w.surface) * (front ? cfg.tyres.gripFront : cfg.tyres.gripRear)
      let stiffness = s.lateralStiffness
      if (!front) {
        const pulled = handbrake
        grip *= pulled ? a.drift.handbrakeGrip : lerp(1, a.drift.rearGrip, drift)
        stiffness *= pulled ? a.drift.handbrakeStiffness : lerp(1, a.drift.rearStiffness, drift)
      }
      if (rider) {
        const over = Math.abs(rider.lean) / cfg.leans!
        // Loose ground: a leaning bike digs itself a rut that holds it, and the back steps out under power.
        if (s.lateralStiffness < 0.45) grip *= (1 + cfg.rider!.rut * over) * (front ? 1 : 1 - cfg.rider!.slide * throttle * over)
        const bank = w.normal.dot(this.left) * Math.sign(rider.lean)
        grip *= 1 + clamp(bank * cfg.rider!.bank, 0, 0.25) * over
      }
      const limit = grip * w.load

      const share = (front ? cfg.drivetrain.frontShare : 1 - cfg.drivetrain.frontShare) / 2
      // Rapier under-weights drive force in its friction ellipse, so wheelspin is limited here.
      const drive = clamp(engineForce * share, -limit * a.traction, limit * a.traction)

      const brakeShare = (front ? cfg.drivetrain.brakeFront : 1 - cfg.drivetrain.brakeFront) / 2
      let brakeForce = Math.min(brake * cfg.drivetrain.brakeForce * brakeShare, limit)
      if (throttle === 0 && reverse === 0) brakeForce += (cfg.body.mass * cfg.drivetrain.engineBraking) / 4
      if (handbrake && !front) brakeForce = limit

      const stabilise = i === arcade.outerWheel && arcade.outerBrake > 0
      if (stabilise) brakeForce = Math.max(brakeForce, Math.min(arcade.outerBrake, limit * 0.6))

      const braked = brake > 0 || (handbrake && !front) || engineForce === 0 || stabilise
      controller.setWheelEngineForce(i, braked ? 0 : drive)
      controller.setWheelBrake(i, braked ? brakeForce * dt : 0)
      controller.setWheelFrictionSlip(i, grip)
      controller.setWheelSideFrictionStiffness(i, stiffness)
      controller.setWheelSteering(i, front ? wheelAngle : 0)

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
    this.applyRollMoment()
    this.applyAntiRoll(dt)
    this.applyResistance(dt)
    this.applyAssists(throttle, brake, grip, dt)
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
    const loose = surfaces[wheels[0].surface].lateralStiffness < 0.45
    rider.update(cfg.rider!, cfg.leans!, {
      steer, hand: controls.steer, throttle, brake, handbrake: controls.handbrake, speed: this.forwardSpeed, wheelbase: cfg.wheels.frontZ - cfg.wheels.rearZ, bars,
      grip: grip * Math.min(cfg.tyres.gripFront, cfg.tyres.gripRear) * (loose ? 1 + cfg.rider!.rut * 0.7 : 1), loose, front, rear, pitch, pitchRate,
      attitude: front || rear ? asin(clamp(forward.dot(n.normalize()), -1, 1)) : pitch,
      yaw, yawRate: this.yawRate, drifting: this.arcade.drifting, landing, slope,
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

  private applyAssists(throttle: number, brake: number, grip: number, dt: number) {
    const { arcade, body, up, velocity } = this
    const a = this.cfg.arcade
    const [ix, iy, iz] = this.cfg.body.inertia

    const yaw = arcade.yawAccel * iy * dt
    body.applyTorqueImpulse({ x: up.x * yaw, y: up.y * yaw, z: up.z * yaw }, false)

    // Brake assist: the pedal always feels decisive, even on snow.
    const speed = velocity.length()
    if (brake > 0 && this.grounded > 0 && speed > 0.5) {
      const dv = Math.min(brake * a.brakeAssist * grip * G * (this.grounded / 4) * dt, speed)
      const k = (-dv * this.cfg.body.mass) / speed
      body.applyImpulse({ x: velocity.x * k, y: velocity.y * k, z: velocity.z * k }, false)
    }

    if (arcade.scrub > 0 && speed > 2) {
      const k = (-arcade.scrub * a.scrub * grip * G * (this.grounded / 4) * dt * this.cfg.body.mass) / speed
      body.applyImpulse({ x: velocity.x * k, y: velocity.y * k, z: velocity.z * k }, false)
    }

    // Mid-drift the sliding tyres eat drive force; throttle still has to carry speed.
    if (arcade.drift > 0 && throttle > 0 && speed > 2 && speed < 30) {
      const angle = Math.min(Math.abs(sin(arcade.slip)) * 2, 1)
      const push = throttle * arcade.drift * angle * a.drift.sustain * grip * G * (this.grounded / 4) * dt
      const k = (push * this.cfg.body.mass) / speed
      body.applyImpulse({ x: velocity.x * k, y: velocity.y * k, z: velocity.z * k }, false)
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
      const t = (over * a.airUpright * 3 - (w.x * forward.x + w.y * forward.y + w.z * forward.z) * a.airDamping * 2) * iz * dt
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
          x: (axis.x * a.airUpright - w.x * a.airDamping) * i * dt,
          y: -w.y * a.airDamping * 0.5 * i * dt,
          z: (axis.z * a.airUpright - w.z * a.airDamping) * i * dt,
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

    const top = d.gears[this.gear - 1]
    const below = this.gear > 1 ? d.gears[this.gear - 2] : 0
    if (this.shiftTimer === 0) {
      if (speed > top * 0.97 && this.gear < d.gears.length) {
        this.gear++
        this.shiftTimer = 0.16
      } else if (speed < below * 0.72 && this.gear > 1) {
        this.gear--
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
    return throttle * Math.min(d.maxForce, d.power / Math.max(speed, 1)) * (this.shiftTimer > 0 ? 0.55 : 1)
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
        const limit = this.mu(w.surface) * w.load
        const used = Math.abs(controller.wheelSideImpulse(i) ?? 0) * 60
        const slide = Math.abs(this.sideSpeed + this.yawRate * (i < 2 ? 1.3 : -1.3)) / 5
        const locked = this.handbrake && i >= 2 && Math.abs(this.forwardSpeed) > 3 ? 0.8 : 0
        w.slip = limit > 0 && used > limit * 0.85 ? clamp(slide, locked, 1) : locked
      } else {
        w.slip = 0
      }
    }
    this.impact = was < 2 && this.grounded >= 2 ? Math.max(0, -this.lastVerticalSpeed) : 0
    // Reaching the stops is a thud of its own, once.
    const deep = Math.max(this.used(0), this.used(1), this.used(2), this.used(3)) > 0.9
    if (deep && !this.deep) this.impact = Math.max(this.impact, 2.5)
    this.deep = deep
    this.lastVerticalSpeed = this.velocity.y
  }

  /**
   * Rapier applies tyre side force almost level with the centre of mass (roll influence is
   * fixed at 0.1), which kills body roll and lateral weight transfer. Put the missing
   * moment back so the car leans and the outer tyres load up.
   */
  private applyRollMoment() {
    const com = this.tmp.copy(this.body.worldCom())
    let moment = 0
    for (let i = 0; i < 4; i++) {
      const w = this.wheels[i]
      if (!w.contact) continue
      const arm = (com.x - w.point.x) * this.up.x + (com.y - w.point.y) * this.up.y + (com.z - w.point.z) * this.up.z
      moment += (this.controller.wheelSideImpulse(i) ?? 0) * arm
    }
    // Side impulse acts along the axle (-X, the car's right) below the centre of mass.
    const t = -moment * (this.cfg.suspension.rollInfluence - 0.1)
    this.body.applyTorqueImpulse({ x: this.forward.x * t, y: this.forward.y * t, z: this.forward.z * t }, false)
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
