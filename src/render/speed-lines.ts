import * as THREE from 'three'

const COUNT = 44
/** Speeds (m/s) between which the streaks fade in: about 65 to 130 km/h. */
const FROM = 18
const FULL = 36

/** Air rushing past the lens: streaks that hang still in the world and only show at speed. */
export class SpeedLines {
  readonly mesh: THREE.Mesh
  private points = Array.from({ length: COUNT }, () => new THREE.Vector3(0, -1e4, 0))
  private position = new THREE.BufferAttribute(new Float32Array(COUNT * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage)
  private material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { opacity: { value: 0 } },
    vertexShader: 'attribute float along; varying float a; void main() { a = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float opacity; varying float a; void main() { gl_FragColor = vec4(1.0, 0.97, 0.92, opacity * a * (1.0 - a) * 4.0); }',
  })
  private dir = new THREE.Vector3()
  private side = new THREE.Vector3()
  private to = new THREE.Vector3()

  constructor() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', this.position)
    g.setAttribute('along', new THREE.BufferAttribute(Float32Array.from({ length: COUNT * 4 }, (_, i) => (i % 4 < 2 ? 0 : 1)), 1))
    g.setIndex(Array.from({ length: COUNT }, (_, i) => [0, 1, 2, 2, 1, 3].map((k) => i * 4 + k)).flat())
    this.mesh = new THREE.Mesh(g, this.material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 6
  }

  update(cam: THREE.Camera, velocity: THREE.Vector3) {
    const speed = velocity.length()
    const k = THREE.MathUtils.smoothstep(speed, FROM, FULL)
    this.mesh.visible = k > 0
    if (!k) return
    this.material.uniforms.opacity.value = 0.3 * k
    this.dir.copy(velocity).divideScalar(speed)
    this.side.set(this.dir.z, 0, -this.dir.x).normalize()
    const length = speed * 0.075
    this.points.forEach((p, i) => {
      this.to.subVectors(p, cam.position)
      const ahead = this.to.dot(this.dir)
      if (ahead < 0.5 || ahead > 60) {
        // Around the edges of the picture, never in front of the road.
        const angle = Math.random() * Math.PI * 1.3 - Math.PI * 0.15
        const r = 3.4 + Math.random() * 6
        const far = ahead < -40 || ahead > 60 ? 4 + Math.random() * 45 : 26 + Math.random() * 24
        p.copy(cam.position).addScaledVector(this.dir, far).addScaledVector(this.side, Math.cos(angle) * r)
        p.y += Math.sin(angle) * r * 0.75
      }
      // A thin quad turned to face the lens.
      this.to.subVectors(p, cam.position).cross(this.dir).normalize().multiplyScalar(0.016)
      const [w, a] = [this.to, i * 4]
      this.position.setXYZ(a, p.x - w.x, p.y - w.y, p.z - w.z)
      this.position.setXYZ(a + 1, p.x + w.x, p.y + w.y, p.z + w.z)
      this.position.setXYZ(a + 2, p.x - w.x + this.dir.x * length, p.y - w.y + this.dir.y * length, p.z - w.z + this.dir.z * length)
      this.position.setXYZ(a + 3, p.x + w.x + this.dir.x * length, p.y + w.y + this.dir.y * length, p.z + w.z + this.dir.z * length)
    })
    this.position.needsUpdate = true
  }
}
