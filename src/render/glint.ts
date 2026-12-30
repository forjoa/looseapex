import * as THREE from 'three'

/** Points of the body that are asked whether they mirror the sun. */
const POINTS = 260

/**
 * The flash of the sun on the paint. A handful of points of the body know which way they face; every
 * frame the ones that throw the sun at the camera pull one small card to them. Two triangles, no
 * extra pass, and the arithmetic is lost in the noise.
 */
export class Glint {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private body: THREE.Mesh | null = null
  private points = new Float32Array(0)
  private eye = new THREE.Vector3()
  private sun = new THREE.Vector3()
  private at = new THREE.Vector3()
  private back = new THREE.Matrix4()
  private shine = 0

  constructor() {
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { size: { value: 0.6 }, shine: { value: 0 }, color: { value: new THREE.Color() } },
        vertexShader: `uniform float size; varying vec2 p;
          void main() {
            p = position.xy;
            vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            // A little nearer than the metal it sits on, and never smaller than a spark far away.
            c.xyz *= 1.0 - 0.22 / max(length(c.xyz), 1.0);
            gl_Position = projectionMatrix * (c + vec4(position.xy * size * (0.7 + 0.045 * -c.z), 0.0, 0.0));
          }`,
        fragmentShader: `uniform float shine; uniform vec3 color; varying vec2 p;
          void main() {
            float r = length(p), rim = max(0.0, 1.0 - r);
            vec2 q = abs(p);
            float rays = exp(-q.y * 46.0) * exp(-q.x * 2.6) + exp(-q.x * 46.0) * exp(-q.y * 3.6);
            float glow = exp(-r * r * 110.0) * 2.2 + exp(-r * 5.4) * 0.4 + rays * 0.9;
            gl_FragColor = vec4(mix(color, vec3(1.0), clamp(glow - 0.5, 0.0, 1.0)) * glow * rim * shine, 1.0);
          }`,
      }),
    )
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = 8
  }

  /** The largest painted piece of the car. Called again when the modelled car has come. */
  wear(root: THREE.Object3D) {
    this.body = null
    let most = 0
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshPhysicalMaterial) || !o.visible) return
      const n = o.geometry.getAttribute('position').count
      if (n > most) [most, this.body] = [n, o]
    })
    const g = (this.body as THREE.Mesh | null)?.geometry
    if (!g) return
    const [position, normal] = [g.getAttribute('position'), g.getAttribute('normal')]
    const n = Math.min(POINTS, position.count)
    this.points = new Float32Array(n * 6)
    for (let i = 0; i < n; i++) {
      const k = Math.floor((i * position.count) / n)
      this.points.set([position.getX(k), position.getY(k), position.getZ(k), normal.getX(k), normal.getY(k), normal.getZ(k)], i * 6)
    }
  }

  /** strength: 0 none .. 1 a clear low sun. */
  update(cam: THREE.Camera, sunDir: THREE.Vector3, color: THREE.Color, strength: number) {
    const { body, points, eye, sun, at } = this
    this.mesh.visible = false
    if (!body || !body.visible || strength <= 0) return
    // The car has just moved, and its matrix has not heard of it yet.
    body.updateWorldMatrix(true, false)
    this.back.copy(body.matrixWorld).invert()
    eye.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(this.back)
    sun.copy(sunDir).transformDirection(this.back)
    let [all, best, x, y, z] = [0, 0, 0, 0, 0]
    for (let i = 0; i < points.length; i += 6) {
      let [a, b, c] = [eye.x - points[i], eye.y - points[i + 1], eye.z - points[i + 2]]
      const d = 1 / Math.hypot(a, b, c)
      // Half way between the eye and the sun: where the surface faces that way, it is a mirror for both.
      a = a * d + sun.x
      b = b * d + sun.y
      c = c * d + sun.z
      const s = (a * points[i + 3] + b * points[i + 4] + c * points[i + 5]) / Math.hypot(a, b, c)
      if (s < 0.9) continue
      if (s > best) best = s
      // Weighted, so that it glides over the body instead of hopping from point to point.
      const w = Math.exp((s - 1) * 900)
      all += w
      x += points[i] * w
      y += points[i + 1] * w
      z += points[i + 2] * w
    }
    const want = all > 0 ? THREE.MathUtils.smoothstep(best, 0.97, 0.997) * strength : 0
    this.shine += (want - this.shine) * 0.25
    if (this.shine < 0.02 || all <= 0) return
    this.mesh.position.copy(at.set(x / all, y / all, z / all).applyMatrix4(body.matrixWorld))
    const u = this.mesh.material.uniforms
    u.shine.value = this.shine
    ;(u.color.value as THREE.Color).copy(color)
    this.mesh.visible = true
  }
}
