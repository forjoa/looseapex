import * as THREE from 'three'
import type { Weather } from '../config/weather.ts'

/** Metres of falling water or snow kept around the lens. It wraps, so it never runs out. */
const BOX = new THREE.Vector3(26, 16, 26)
const looks = {
  rain: { count: 1100, fall: new THREE.Vector3(1.6, -17, 0.8), stretch: 0.034, width: 0.009, color: '#dfe8ee', opacity: 0.42 },
  snow: { count: 1300, fall: new THREE.Vector3(1.1, -2.1, 0.6), stretch: 0.012, width: 0.022, color: '#ffffff', opacity: 0.9 },
}

/** Rain or snow in one draw call, moved entirely in the vertex shader. */
export class Falling {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
  private look: (typeof looks)['rain']
  private drift = new THREE.Vector3()
  private rel = new THREE.Vector3()

  constructor(kind: Exclude<Weather, 'dry'>, calm: boolean, share = 1) {
    this.look = looks[kind]
    const count = Math.round(this.look.count * share * (calm ? 0.4 : 1))
    const g = new THREE.InstancedBufferGeometry()
    g.instanceCount = count
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3))
    g.setIndex([0, 1, 2, 2, 1, 3])
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 3 }, Math.random), 3))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        box: { value: BOX }, shift: { value: new THREE.Vector3() }, streak: { value: new THREE.Vector3() },
        width: { value: this.look.width }, color: { value: new THREE.Color(this.look.color) }, opacity: { value: this.look.opacity },
      },
      vertexShader: `
        attribute vec3 seed; uniform vec3 box; uniform vec3 shift; uniform vec3 streak; uniform float width; varying float fade;
        void main() {
          vec3 p = mod(seed * box + shift, box) - box * 0.5;
          vec3 along = streak + normalize(streak) * width * 2.0;
          vec3 side = normalize(cross(p, along)) * width;
          float d = length(p);
          fade = smoothstep(1.2, 3.5, d) * (1.0 - smoothstep(9.0, 13.0, d));
          gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p + side * position.x - along * position.y, 1.0);
        }`,
      fragmentShader: 'uniform vec3 color; uniform float opacity; varying float fade; void main() { gl_FragColor = vec4(color, opacity * fade); }',
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 7
  }

  /** The streaks lean with the speed of the car: what falls straight down comes at the windscreen. */
  update(dt: number, cam: THREE.Vector3, velocity: THREE.Vector3) {
    const { fall, stretch } = this.look
    this.drift.addScaledVector(fall, dt)
    const { shift, streak } = this.mesh.material.uniforms
    for (const k of ['x', 'y', 'z'] as const) {
      this.drift[k] %= BOX[k]
      shift.value[k] = (this.drift[k] - cam[k]) % BOX[k]
    }
    streak.value.copy(this.rel.copy(fall).sub(velocity).multiplyScalar(stretch))
  }
}
