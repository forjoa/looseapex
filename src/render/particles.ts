import * as THREE from 'three'

const vertex = /* glsl */ `
attribute vec3 velocity;
attribute vec4 life; // birth, duration, start size, end size
attribute vec4 look; // rgb, gravity
uniform float time;
uniform float scale;
uniform float widest;
uniform vec3 shade;
varying vec4 vColor;
varying float vSoft;
#include <fog_pars_vertex>
void main() {
  float age = time - life.x;
  float t = age / life.y;
  if (t < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  // Velocity dies off quickly (air), gravity only matters for heavy bits.
  vec3 p = position + velocity * (1.0 - exp(-2.2 * age)) / 2.2;
  p.y -= 0.5 * look.w * age * age;
  float size = mix(life.z, life.w, sqrt(t));
  // Smoke stands on the road as it swells, and its flat pictures are held a little nearer to the
  // eye than they are: else the road would cut each of them off in a straight line.
  float smoke = look.w < 0.0 ? 1.0 : 0.0;
  p.y += smoke * size * 0.3;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vec4 near4 = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + smoke * size * 0.45, -0.3), 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_Position.z = mix(gl_Position.z, near4.z / near4.w * gl_Position.w, smoke);
  vSoft = smoke;
  gl_PointSize = min(size * scale / -mvPosition.z, widest);
  // Fade when right in front of the lens so spray never blinds the driver.
  float near = smoothstep(1.2, 4.0, -mvPosition.z);
  // What rises is smoke, and thicker than dust.
  vColor = vec4(look.rgb * shade, (look.w > 5.0 ? 1.0 : (look.w < 0.0 ? 0.6 : 0.42) * (1.0 - t) * min(1.0, t * 10.0)) * near);
  #include <fog_vertex>
}`
const fragment = /* glsl */ `
varying vec4 vColor;
varying float vSoft;
#include <fog_pars_fragment>
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0) discard;
  gl_FragColor = vec4(vColor.rgb, vColor.a * mix(1.0 - r * r, (1.0 - r) * (1.0 - r) * 1.25, vSoft));
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

/** Ring buffer of particles animated entirely in the vertex shader: spawning is the only cost. */
export class Particles {
  readonly points: THREE.Points
  /** Quality scale: fraction of spawns kept. */
  density = 1
  private time = 0
  private head = 0
  private pending = 0
  private capacity: number
  private material: THREE.ShaderMaterial
  private attrs: Record<'position' | 'velocity' | 'life' | 'look', THREE.BufferAttribute>
  private color = new THREE.Color()

  constructor(capacity = 700) {
    this.capacity = capacity
    const make = (n: number) => new THREE.BufferAttribute(new Float32Array(capacity * n), n).setUsage(THREE.DynamicDrawUsage)
    this.attrs = { position: make(3), velocity: make(3), life: make(4), look: make(4) }
    this.attrs.life.array.fill(-1e6)
    const geo = new THREE.BufferGeometry()
    for (const [k, a] of Object.entries(this.attrs)) geo.setAttribute(k, a)
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 }, scale: { value: 700 }, widest: { value: 260 }, shade: { value: new THREE.Vector3(1, 1, 1) } }]),
      transparent: true,
      depthWrite: false,
      fog: true,
    })
    this.points = new THREE.Points(geo, this.material)
    this.points.frustumCulled = false
    this.points.renderOrder = 5
  }

  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: THREE.ColorRepresentation, duration: number, size0: number, size1: number, gravity = 0) {
    if (this.density < 1 && Math.random() > this.density) return
    const i = this.head
    const { position, velocity, life, look } = this.attrs
    position.setXYZ(i, x, y, z)
    velocity.setXYZ(i, vx, vy, vz)
    life.setXYZW(i, this.time, duration, size0, size1)
    this.color.set(color)
    look.setXYZW(i, this.color.r, this.color.g, this.color.b, gravity)
    this.head = (i + 1) % this.capacity
    this.pending++
  }

  /** pixelHeight: drawing buffer height; tanHalfFov: for perspective point size. */
  update(dt: number, pixelHeight: number, tanHalfFov: number) {
    this.time += dt
    this.material.uniforms.time.value = this.time
    this.material.uniforms.scale.value = pixelHeight / (2 * tanHalfFov)
    // No puff may fill the picture, on any screen: 260 px were a quarter of 1080, and a speck on a dense phone.
    this.material.uniforms.widest.value = Math.max(260, pixelHeight * 0.24)
    if (!this.pending) return
    const n = Math.min(this.pending, this.capacity)
    const start = (this.head - n + this.capacity) % this.capacity
    for (const a of Object.values(this.attrs)) {
      a.clearUpdateRanges()
      if (start + n <= this.capacity) a.addUpdateRange(start * a.itemSize, n * a.itemSize)
      else {
        a.addUpdateRange(start * a.itemSize, (this.capacity - start) * a.itemSize)
        a.addUpdateRange(0, (start + n - this.capacity) * a.itemSize)
      }
      a.needsUpdate = true
    }
    this.pending = 0
  }

  /** Unlit as they are, somebody has to tell them it is dark: 0 by day, 0.8 by moonlight. */
  dim(dark: number) {
    this.material.uniforms.shade.value.set(1 - 1.06 * dark, 1 - 1.02 * dark, 1 - 0.88 * dark)
  }

  clear() {
    this.attrs.life.array.fill(-1e6)
    this.attrs.life.clearUpdateRanges()
    this.attrs.life.needsUpdate = true
  }
}
