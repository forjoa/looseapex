import * as THREE from 'three'

/** One moment of the day. */
interface Hour {
  at: number
  top: string
  mid: string
  low: string
  sun: string
  power: number
  /** Height and side of the sun or the moon. */
  dir: [number, number, number]
  sky: string
  ground: string
  ambient: number
  night: number
}
/** Metres for a whole day: it starts at sunset, because that is when motorways look best. */
const DAY = 14_000
const hours: Hour[] = [
  { at: 0, top: '#3a3f7e', mid: '#e0787a', low: '#ffb070', sun: '#ffb070', power: 2.9, dir: [0.42, 0.22, 0.88], sky: '#b9b2dc', ground: '#7d6a70', ambient: 1.9, night: 0.35 },
  { at: 0.12, top: '#1d1f52', mid: '#8a3f7c', low: '#ff6f6b', sun: '#ff8a7a', power: 1.5, dir: [0.5, 0.12, 0.86], sky: '#8f86c8', ground: '#5c4a60', ambient: 1.6, night: 0.75 },
  { at: 0.24, top: '#080b26', mid: '#1c1e55', low: '#57307c', sun: '#9fb4ff', power: 0.85, dir: [-0.4, 0.7, 0.5], sky: '#6f78c0', ground: '#3a3550', ambient: 1.35, night: 1 },
  { at: 0.55, top: '#0a1030', mid: '#232a66', low: '#3f4f96', sun: '#a9bcff', power: 0.9, dir: [-0.5, 0.6, 0.4], sky: '#7480c6', ground: '#3b3853', ambient: 1.35, night: 1 },
  { at: 0.66, top: '#5a78b8', mid: '#f0a9a0', low: '#ffd9ae', sun: '#ffd0a0', power: 2.4, dir: [-0.6, 0.22, 0.76], sky: '#c4c6ea', ground: '#80727a', ambient: 1.9, night: 0.3 },
  { at: 0.78, top: '#2f74c4', mid: '#8ec4ea', low: '#dcebf0', sun: '#fff0d4', power: 3.3, dir: [-0.4, 0.75, 0.5], sky: '#cfe2f6', ground: '#8d8a78', ambient: 2.1, night: 0 },
  { at: 0.92, top: '#4a7ab8', mid: '#e8c39a', low: '#ffd79c', sun: '#ffdca4', power: 3.4, dir: [0.4, 0.4, 0.8], sky: '#cdd0ea', ground: '#8b7c74', ambient: 2.05, night: 0 },
]

/** The light over the highway: a day that goes by with the kilometres. */
export class HighwaySky {
  readonly dome: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  readonly fog = new THREE.Color()
  readonly sunDir = new THREE.Vector3(0, 1, 0)
  /** 0 day .. 1 night. */
  night = 0
  private a = new THREE.Color()
  private b = new THREE.Color()

  constructor() {
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1400, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sun: { value: this.sunDir }, night: { value: 0 } },
        vertexShader: 'varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 glow; uniform vec3 sun; uniform float night; varying vec3 dir;
          float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }

          float vnoise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1, 0), 1.0)), f.x),
                       mix(hash(vec3(i + vec2(0, 1), 1.0)), hash(vec3(i + vec2(1, 1), 1.0)), f.x), f.y);
          }
          // Cloud bands: stretched noise, lit on the sun side, gone at the horizon and overhead.
          vec3 clouds(vec3 d, vec3 sunDir, vec3 lit, vec3 shade, float amount) {
            vec2 p = d.xz / (abs(d.y) + 0.18);
            float n = vnoise(p * 1.4) * 0.65 + vnoise(p * 3.7 + 9.0) * 0.35;
            float band = smoothstep(0.52, 0.78, n) * smoothstep(0.02, 0.14, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y));
            vec3 c = mix(shade, lit, pow(max(dot(d, sunDir), 0.0), 3.0) * 0.85 + 0.15);
            return c * band * amount;
          }
          void main() {
            vec3 d = normalize(dir);
            float h = max(d.y, 0.0);
            float s = max(dot(d, sun), 0.0);
            vec3 c = mix(low, mid, smoothstep(0.0, 0.2, h));
            c = mix(c, top, smoothstep(0.12, 0.6, h));
            c = mix(c, clouds(d, sun, low, mid, 1.0), smoothstep(0.52, 0.78, vnoise(d.xz / (abs(d.y) + 0.18) * 1.4) * 0.65 + vnoise(d.xz / (abs(d.y) + 0.18) * 3.7 + 9.0) * 0.35) * smoothstep(0.02, 0.14, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y)) * (1.0 - night * 0.85) * 0.55);
            float disc = smoothstep(mix(0.9975, 0.9988, night), mix(0.998, 0.9991, night), s);
            // The sun is cut into bands towards its foot, as it should be on a night like this.
            float bands = mix(smoothstep(0.25, 0.3, fract((d.y - sun.y) * 95.0)), 1.0, step(sun.y, d.y));
            c += glow * (pow(s, 14.0) * 0.22 + pow(s, 160.0) * 0.4) + glow * disc * mix(1.0, bands, 1.0 - night) * 1.3;
            vec3 cell = floor(d * 150.0);
            float star = step(0.9965, hash(cell)) * smoothstep(0.5, 0.1, length(fract(d * 150.0) - 0.5));
            c += star * night * night * smoothstep(0.03, 0.3, h) * 0.9;
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.dome.renderOrder = 12
    this.dome.frustumCulled = false
  }

  /** Paints the hour that belongs to this far along the road. yaw: which way the road is heading here. */
  update(distance: number, sun: THREE.DirectionalLight, ambient: THREE.HemisphereLight, covered: number) {
    const t = (Math.max(0, distance) / DAY) % 1
    let i = hours.length - 1
    while (hours[i].at > t) i--
    const [from, to] = [hours[i], hours[(i + 1) % hours.length]]
    const span = (to.at || 1) - from.at
    const k = THREE.MathUtils.smoothstep((t - from.at) / span, 0, 1)
    const u = this.dome.material.uniforms
    const mix = (out: THREE.Color, a: string, b: string) => out.copy(this.a.set(a)).lerp(this.b.set(b), k)
    const num = (a: number, b: number) => a + (b - a) * k
    mix(u.top.value, from.top, to.top)
    mix(u.mid.value, from.mid, to.mid)
    mix(u.low.value, from.low, to.low)
    mix(u.glow.value, from.sun, to.sun)
    this.night = u.night.value = num(from.night, to.night)
    this.sunDir.set(num(from.dir[0], to.dir[0]), num(from.dir[1], to.dir[1]), num(from.dir[2], to.dir[2])).normalize()
    this.fog.copy(u.low.value as THREE.Color).lerp(u.mid.value as THREE.Color, 0.35).lerp(this.a.set('#40353a'), covered * 0.85)
    sun.color.copy(u.glow.value as THREE.Color)
    sun.intensity = num(from.power, to.power) * (1 - covered)
    mix(ambient.color, from.sky, to.sky).lerp(this.a.set('#ffd9a8'), covered * 0.8)
    mix(ambient.groundColor, from.ground, to.ground).lerp(this.a.set('#8a7460'), covered * 0.8)
    ambient.intensity = num(from.ambient, to.ambient) * (1.75 + this.night * 0.9) * (1 - covered) + covered * 2.6
  }
}
