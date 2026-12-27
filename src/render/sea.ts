import * as THREE from 'three'
import { palette as P } from '../config/palette.ts'
import type { Terrain } from '../sim/terrain.ts'
import { rng } from '../sim/util.ts'
import { box, merge, tint } from './geo.ts'

const cylinder = (top: number, bottom: number, h: number, y: number, n = 9) => new THREE.CylinderGeometry(top, bottom, h, n).translate(0, y, 0)

/** White tower, red bands, on a rock of its own. Stands on the water line at y = 0. */
const lighthouse = () => merge([
  tint(cylinder(7, 13, 9, 0.5, 8), P.rock),
  tint(cylinder(5, 8, 3, 6, 7), P.rockTop),
  tint(cylinder(1.75, 2.4, 15, 14.5), '#fbf5e8'),
  tint(cylinder(2.1, 2.24, 3, 14.2), P.paint),
  tint(cylinder(2.5, 2.5, 0.4, 22.2), P.cladding),
  tint(cylinder(1.3, 1.3, 2.2, 23.4), '#ffe9a8'),
  tint(new THREE.ConeGeometry(1.9, 1.6, 9).translate(0, 25.2, 0), P.paint),
  tint(box(4, 3, 5, 5, 8.4, 0), '#fbf5e8'),
])

const boat = () => merge([
  tint(new THREE.CylinderGeometry(1.1, 0.5, 1.2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 3).translate(0, 0.2, 0), '#fbf5e8'),
  tint(box(0.12, 9, 0.12, 0, 5, 0.4), P.cladding),
  tint(new THREE.BufferGeometry().setFromPoints([[0, 1.6, 0.2], [0, 9.3, 0.3], [0, 1.6, -3.4], [0, 1.6, 0.6], [0, 1.4, 3.2], [0, 8.6, 0.5]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), '#fff6e4'),
])

/** One plane that follows the camera, painted in the shader: swell, glitter under the sun, haze. */
export class Sea {
  readonly group = new THREE.Group()
  private water: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private boats: { mesh: THREE.Mesh; phase: number }[] = []
  private level: number

  constructor(t: Terrain, sun: THREE.Vector3, night = false) {
    const sea = t.sea!
    this.level = sea.level
    this.water = new THREE.Mesh(
      new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          time: { value: 0 }, sun: { value: sun }, glow: { value: new THREE.Color(P.sun) },
          deep: { value: new THREE.Color(night ? '#060f2a' : t.weather === 'dry' ? '#07496b' : '#2b4654') }, light: { value: new THREE.Color(night ? '#1c3566' : t.weather === 'dry' ? '#1d8f9e' : '#5d7f88') }, haze: { value: new THREE.Color(P.fog) },
        },
        vertexShader: 'varying vec3 at; void main() { vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `
          uniform float time; uniform vec3 sun; uniform vec3 glow; uniform vec3 deep; uniform vec3 light; uniform vec3 haze; varying vec3 at;
          float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          void main() {
            vec3 to = at - cameraPosition;
            float d = length(to);
            vec3 look = to / d;
            float near = 1.0 - smoothstep(60.0, 420.0, d);
            float swell = noise(at.xz * vec2(0.05, 0.11) + time * vec2(0.22, 0.1));
            float chop = noise(at.xz * vec2(0.32, 0.55) - time * vec2(0.5, 0.35));
            vec3 c = mix(deep, light, swell * 0.55 + chop * 0.25 * near);
            c = mix(c, vec3(1.0, 0.98, 0.93), smoothstep(0.84, 0.88, chop * 0.6 + swell * 0.45) * near * 0.7);
            // The sun's road across the water.
            vec3 n = normalize(vec3((swell - 0.5) * 0.35 + (chop - 0.5) * 0.3, 1.0, (chop - 0.5) * 0.4));
            float fres = pow(1.0 - abs(look.y), 3.0);
            c = mix(c, haze, fres * 0.45);
            c += glow * pow(max(dot(reflect(look, n), sun), 0.0), 60.0) * 1.25;
            c += glow * pow(max(dot(reflect(look, n), sun), 0.0), 8.0) * 0.12;
            c = mix(c, haze, pow(1.0 - abs(look.y), 8.0) * 0.2 + smoothstep(300.0, 1450.0, d) * 0.7);
            gl_FragColor = vec4(c, mix(0.84, 1.0, smoothstep(20.0, 120.0, d)));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    )
    this.water.frustumCulled = false
    this.water.renderOrder = 1
    this.group.add(this.water)

    const { road } = t
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, fog: false })
    const out = (share: number, d: number) => {
      const i = Math.round(share * (road.count - 1))
      return new THREE.Vector3(road.x[i] + Math.cos(road.yaw[i]) * d, sea.level, road.z[i] - Math.sin(road.yaw[i]) * d)
    }
    const tower = new THREE.Mesh(lighthouse(), material)
    tower.position.copy(out(sea.lighthouse, 72))
    tower.scale.setScalar(1.25)
    if (night) tower.add(new THREE.Mesh(cylinder(1.4, 1.4, 1.9, 23.4), new THREE.MeshBasicMaterial({ color: '#ffe9a8', fog: false })))
    this.group.add(tower)
    const r = rng(90)
    const hull = boat()
    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(hull, material)
      mesh.position.copy(out(i / 9 + r() * 0.08, 150 + r() * 260))
      mesh.rotation.y = r() * 6.28
      mesh.scale.setScalar(0.9 + r() * 0.8)
      this.boats.push({ mesh, phase: r() * 6 })
      this.group.add(mesh)
    }
  }

  update(dt: number, camera: THREE.Vector3) {
    const { time } = this.water.material.uniforms
    time.value += dt
    this.water.position.set(camera.x, this.level, camera.z)
    for (const { mesh, phase } of this.boats) {
      mesh.position.y = this.level + Math.sin(time.value * 0.9 + phase) * 0.25
      mesh.rotation.z = Math.sin(time.value * 0.7 + phase) * 0.06
    }
  }
}
