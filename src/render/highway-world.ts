import * as THREE from 'three'
import { WALL_LEFT, WALL_RIGHT } from '../config/highway.ts'
import type { Highway } from '../sim/highway.ts'
import { HighwayLand, inTunnel, lift, regionAt, slope } from './highway-land.ts'
import { HighwaySky } from './highway-sky.ts'
import { TrafficMesh } from './traffic-mesh.ts'
import type { Particles } from './particles.ts'

/** A sign over all four lanes that can say anything. */
class Gantry {
  readonly group = new THREE.Group()
  at = -1
  private canvas = document.createElement('canvas')
  private texture: THREE.CanvasTexture

  constructor() {
    this.canvas.width = 512
    this.canvas.height = 128
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.anisotropy = 4
    const steel = new THREE.MeshLambertMaterial({ color: '#8b8d96' })
    const bar = (w: number, h: number, d: number, x: number, y: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel)
      m.position.set(x, y, 0.3)
      this.group.add(m)
    }
    const middle = (WALL_LEFT + WALL_RIGHT) / 2
    bar(0.35, 8.2, 0.35, WALL_LEFT + 0.9, 4.1)
    bar(0.35, 8.2, 0.35, WALL_RIGHT - 0.9, 4.1)
    bar(WALL_LEFT - WALL_RIGHT + 1.8, 0.3, 0.3, middle, 8)
    bar(WALL_LEFT - WALL_RIGHT + 1.8, 0.3, 0.3, middle, 6.4)
    const board = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 2.8).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: this.texture }))
    board.position.set(0, 7.2, 0.05)
    this.group.add(board)
    this.group.visible = false
  }

  put(run: Highway, s: number, text: string, back: string) {
    this.at = s
    const p = run.path.at(s)
    this.group.position.set(p.x, lift(s), p.z)
    this.group.rotation.set(0, p.yaw, 0)
    this.group.visible = true
    const g = this.canvas.getContext('2d')!
    g.fillStyle = back
    g.fillRect(0, 0, 512, 128)
    g.strokeStyle = '#fff6e6'
    g.lineWidth = 6
    g.strokeRect(9, 9, 494, 110)
    g.fillStyle = '#fff6e6'
    g.font = 'italic 900 78px system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, 256, 68, 460)
    this.texture.needsUpdate = true
  }
}

/** The endless road as a picture: land, sky, traffic, signs, and the glow in front of the car. */
export class HighwayWorld {
  readonly group = new THREE.Group()
  readonly sky = new HighwaySky()
  /** 0 in the open .. 1 inside a tunnel. */
  covered = 0
  /** 0 by day in the open .. 1 at night or in a tunnel. */
  dark = 0
  readonly land: HighwayLand
  private traffic: TrafficMesh
  private kilometre = new Gantry()
  private record = new Gantry()
  private beam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private flames: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private flame = 0
  private run: Highway
  private fresh = true

  constructor(run: Highway) {
    this.run = run
    this.land = new HighwayLand(run.path)
    this.traffic = new TrafficMesh(run)
    // Light on the road ahead. Bent along the road, because light that leaves it looks wrong.
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 6, 14), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { power: { value: 0 } },
      vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float power; varying vec2 at; void main() { float x = abs(at.x - 0.5) * 2.0; float wide = 0.28 + at.y * 0.72; float a = smoothstep(wide, wide * 0.25, x) * smoothstep(0.0, 0.1, at.y) * pow(1.0 - at.y, 1.5); gl_FragColor = vec4(vec3(1.0, 0.92, 0.74) * a * power, 1.0); }',
    }))
    this.beam.frustumCulled = false
    this.beam.renderOrder = 3
    const jet = (x: number, r: number, z: number) => new THREE.ConeGeometry(r, 1, 7, 1, true).rotateX(-Math.PI / 2).translate(x, 0, z)
    this.flames = new THREE.Mesh(jet(0, 0.12, -0.5), new THREE.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }))
    this.flames.visible = false
    this.group.add(this.land.group, this.traffic.group, this.kilometre.group, this.record.group, this.beam)
  }

  /** Goes on the back of the car. */
  get exhaust() {
    return this.flames
  }

  reset() {
    this.fresh = true
    this.kilometre.at = this.record.at = -1
    this.kilometre.group.visible = this.record.group.visible = false
  }

  /** Lifts something from the flat world of the simulation onto the drawn road. */
  raise(root: THREE.Object3D, s: number) {
    root.position.y += lift(s)
    tilt.setFromAxisAngle(side.set(Math.cos(this.run.spot.yaw), 0, -Math.sin(this.run.spot.yaw)), -Math.atan(slope(s)))
    root.quaternion.premultiply(tilt)
  }

  update(dt: number, ahead: number, reach: number, scale: number, sun: THREE.DirectionalLight, ambient: THREE.HemisphereLight) {
    const { run } = this
    const { s } = run.spot
    const start = run.spot.s - run.distance
    this.covered += ((inTunnel(s + 6) ? 1 : 0) - this.covered) * (this.fresh ? 1 : 1 - Math.exp(-5 * dt))
    this.sky.update(run.from + run.distance, sun, ambient, this.covered)
    const { night } = this.sky
    this.land.glow.color.setScalar(Math.max(0.35 + night * 0.95, this.covered))
    this.land.update(s, reach, this.fresh)
    this.fresh = false
    this.traffic.update(dt, ahead, night, reach, scale)

    const next = start + (Math.floor(run.distance / 1000 + 0.02) + 1) * 1000
    if (run.phase !== 'waiting' && this.kilometre.at !== next && (this.kilometre.at < s - 15 || !this.kilometre.group.visible)) this.kilometre.put(run, next, `${Math.round((next - start) / 1000)} km`, '#1c5fa8')
    const far = run.best?.splits[0]
    if (far && this.record.at < 0 && run.phase === 'racing' && far > 150) this.record.put(run, start + far, 'your best', '#c8401a')

    const lit = Math.max(night, this.covered * 0.7)
    this.dark = lit
    this.beam.visible = lit > 0.05
    if (this.beam.visible) this.shine(lit)
    this.flame += ((run.boosting ? 1 : 0) - this.flame) * (1 - Math.exp(-14 * dt))
    this.flames.visible = this.flame > 0.05
    this.flames.scale.set(1, 1, this.flame * (0.8 + Math.random() * 0.7))
  }

  private shine(power: number) {
    this.beam.material.uniforms.power.value = power * 0.3
    const { path, spot } = this.run
    const p = this.beam.geometry.attributes.position
    const o = path.at(spot.s, spot.lateral)
    const y0 = lift(spot.s)
    this.beam.position.set(o.x, y0, o.z)
    for (let j = 0; j <= 14; j++) for (let i = 0; i <= 6; i++) {
      const s = spot.s + 2 + (1 - j / 14) * 62
      const l = Math.min(WALL_LEFT, Math.max(WALL_RIGHT, spot.lateral + (i / 6 - 0.5) * 15))
      const q = path.at(s, l)
      p.setXYZ(j * 7 + i, q.x - o.x, lift(s) - y0 + 0.04, q.z - o.z)
    }
    p.needsUpdate = true
  }

  /** Bits of car, glass and sparks. */
  burst(particles: Particles, at: THREE.Vector3, velocity: THREE.Vector3) {
    for (let i = 0; i < 130; i++) {
      const a = Math.random() * Math.PI * 2
      const out = 2 + Math.random() * 9
      const color = ['#ffd27a', '#ff8a3c', '#fff6e6', '#3d3a46', '#bcd3e4'][i % 5]
      particles.spawn(at.x, at.y + 0.6, at.z, velocity.x * 0.8 + Math.cos(a) * out, 2 + Math.random() * 7, velocity.z * 0.8 + Math.sin(a) * out, color, 0.8 + Math.random() * 0.9, 0.06 + Math.random() * 0.14, 0.04, 9.8)
    }
    for (let i = 0; i < 26; i++) particles.spawn(at.x, at.y + 0.5, at.z, velocity.x * 0.5 + (Math.random() - 0.5) * 8, 1 + Math.random() * 2.5, velocity.z * 0.5 + (Math.random() - 0.5) * 8, i % 3 ? '#8c8890' : '#d9d4cf', 1.6, 0.8, 4.5)
  }

  /** Steel on steel. side: which wall, +1 left. */
  sparks(particles: Particles, at: THREE.Vector3, velocity: THREE.Vector3, side: number) {
    const { yaw } = this.run.spot
    const [x, z] = [at.x + Math.cos(yaw) * side * (this.run.width / 2), at.z - Math.sin(yaw) * side * (this.run.width / 2)]
    for (let i = 0; i < 3; i++) particles.spawn(x, at.y + 0.1 + Math.random() * 0.4, z, velocity.x * 0.75 - Math.cos(yaw) * side * Math.random() * 5, 1 + Math.random() * 4, velocity.z * 0.75 + Math.sin(yaw) * side * Math.random() * 5, i ? '#ffc861' : '#fff6e6', 0.55, 0.08, 0.03, 9.8)
  }

  get region() {
    return regionAt(this.run.spot.s)
  }
}
const tilt = new THREE.Quaternion()
const side = new THREE.Vector3()
