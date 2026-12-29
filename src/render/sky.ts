import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import { makeNoise } from '../sim/noise.ts'

export interface Landmark { towards: number; width: number; height: number; snow: number; top: number; chest?: boolean }

/** Gradient dome plus a ring of far peaks. Drawn after the land, so only the pixels that show cost anything. */
export function buildSky(sun: THREE.Vector3, sea = false, peaks = true, night = false, landmarks: readonly Landmark[] = []): THREE.Group {
  const group = new THREE.Group()
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(P.skyTop) },
        mid: { value: new THREE.Color(P.skyMid) },
        horizon: { value: new THREE.Color(P.horizon) },
        fogColor: { value: new THREE.Color(P.fog) },
        sun: { value: sun }, glow: { value: new THREE.Color(P.sun) }, night: { value: Number(night) },
      },
      vertexShader: `varying vec3 dir; void main() { dir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 fogColor; uniform vec3 sun; uniform vec3 glow; uniform float night; varying vec3 dir;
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
          vec3 c = mix(fogColor, mid, smoothstep(0.0, 0.16, h));
          c = mix(c, top, smoothstep(0.1, 0.62, h));
          c = mix(c, horizon, pow(s, 6.0) * 0.55);
          c = mix(c, clouds(d, sun, horizon, mid, 1.0), smoothstep(0.52, 0.78, vnoise(d.xz / (abs(d.y) + 0.18) * 1.4) * 0.65 + vnoise(d.xz / (abs(d.y) + 0.18) * 3.7 + 9.0) * 0.35) * smoothstep(0.02, 0.14, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y)) * (1.0 - night * 0.85) * 0.55);
          c += glow * (pow(s, 90.0) * 0.35 + smoothstep(0.9992, 0.9996, s) * 1.2);
          if (night > 0.0) c += step(0.9965, hash(floor(d * 150.0))) * smoothstep(0.5, 0.1, length(fract(d * 150.0) - 0.5)) * smoothstep(0.03, 0.3, h) * 0.9;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  dome.renderOrder = 12
  dome.frustumCulled = false
  group.add(dome)

  // Two layers of peaks, already hazed: distance is painted on, not rendered.
  const { fbm } = makeNoise(31)
  const haze = new THREE.Color(P.fog)
  if (peaks) for (const [radius, height, base, tint, fade] of [[1250, 330, 60, P.peakFar, 0.45], [1000, 210, 20, P.peakNear, 0.3]] as const) {
    const pos: number[] = []
    const col: number[] = []
    const n = 72
    const rock = new THREE.Color(tint).lerp(haze, fade)
    const cap = new THREE.Color(P.peakCap).lerp(haze, fade * 0.8)
    const foot = haze.clone()
    const peak = (i: number) => {
      const a = (i % n) / n * Math.PI * 2
      const r = Math.abs(fbm(Math.cos(a) * 5 + radius, Math.sin(a) * 5, 3)) * 1.5 + (i % 2 ? 0.28 : 0.02)
      // Open horizon over the water, which is always on the +X side: the range sinks into it.
      const land = sea ? 1 - THREE.MathUtils.smoothstep(Math.cos(a), -0.75, 0.05) : 1
      return { x: Math.cos(a) * radius, z: Math.sin(a) * radius, y: (base + r * height) * land - 90 * (1 - land) }
    }
    const v = (x: number, y: number, z: number, k: THREE.Color) => (pos.push(x, y, z), col.push(k.r, k.g, k.b))
    for (let i = 0; i < n; i++) {
      if (sea && Math.cos((i / n) * Math.PI * 2) > 0.1) continue
      const a = peak(i)
      const b = peak(i + 1)
      const lit = new THREE.Color().copy(rock).multiplyScalar(i % 2 ? 1.1 : 0.92)
      v(a.x, -160, a.z, foot); v(b.x, -160, b.z, foot); v(a.x, a.y, a.z, lit)
      v(b.x, -160, b.z, foot); v(b.x, b.y, b.z, lit); v(a.x, a.y, a.z, lit)
      // Snow cap on the higher points.
      const top = i % 2 ? a : b
      const low = i % 2 ? b : a
      if (top.y > base + height * 0.42) {
        const k = 0.42
        // A touch nearer than the rock, or the two would fight for the same pixels.
        const snow = (x: number, y: number, z: number) => v(x * 0.985, y, z * 0.985, cap)
        snow(top.x, top.y + 1, top.z)
        snow(top.x, top.y - height * 0.2, top.z)
        snow(top.x + (low.x - top.x) * k, top.y + (low.y - top.y) * k, top.z + (low.z - top.z) * k)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }))
    ring.renderOrder = radius < 1100 ? 10 : 11
    ring.frustumCulled = false
    group.add(ring)
  }
  if (landmarks.length) group.add(standing(landmarks, haze))
  return group
}

/** Single mountains in front of the ring, hazed like it. */
function standing(landmarks: readonly Landmark[], haze: THREE.Color) {
  const [pos, col]: number[][] = [[], []]
  const v = (p: readonly [number, number, number], k: THREE.Color) => (pos.push(...p), col.push(k.r, k.g, k.b))
  const FAR = 940
  for (const m of landmarks) {
    const [s, c] = [Math.sin(m.towards), Math.cos(m.towards)]
    const at = (x: number, y: number, near = 0): [number, number, number] => [s * (FAR - near) + c * x, y, c * (FAR - near) - s * x]
    const rock = new THREE.Color(P.peakNear).lerp(haze, 0.32)
    const foot = haze.clone()
    const cap = new THREE.Color(P.peakCap).lerp(haze, 0.12)
    // Slopes that steepen towards the top, the way a volcano has them.
    const N = 9
    const half = (t: number) => (m.width / 2) * (m.top + (1 - m.top) * (1 - t) ** 1.35)
    const tone = (t: number, lit: number) => (m.snow && t > 1 - m.snow ? cap : foot.clone().lerp(rock, Math.min(1, t * 2.4 + 0.15))).clone().multiplyScalar(lit)
    for (let i = 0; i < N; i++) {
      const [t0, t1] = [i / N, (i + 1) / N]
      const [y0, y1] = [-60 + t0 * m.height, -60 + t1 * m.height]
      // A lit side and a shaded one, and the edge between them wanders.
      const edge = (t: number, k: number) => half(t) * (0.12 + 0.1 * Math.sin(k * 2.3))
      for (const [a0, b0, a1, b1, lit] of [[-half(t0), edge(t0, i), -half(t1), edge(t1, i + 1), 0.92], [edge(t0, i), half(t0), edge(t1, i + 1), half(t1), 1.06]]) {
        const [k0, k1] = [tone(t0 + 0.001, lit), tone(t1 - 0.001, lit)]
        v(at(a0, y0), k0); v(at(b0, y0), k0); v(at(a1, y1), k1)
        v(at(b0, y0), k0); v(at(b1, y1), k1); v(at(a1, y1), k1)
      }
    }
    if (m.chest) {
      const y = m.height - 62
      const w = m.width * 0.05
      const k = rock.clone().multiplyScalar(0.86)
      v(at(-w, y, 2), k); v(at(w, y, 2), k); v(at(-w * 0.9, y + 26, 2), k); v(at(w, y, 2), k); v(at(w * 0.9, y + 26, 2), k); v(at(-w * 0.9, y + 26, 2), k)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }))
  mesh.renderOrder = 9.5
  mesh.frustumCulled = false
  return mesh
}
