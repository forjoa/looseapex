import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Paint a whole geometry one colour (vertex colours), drop uvs/indices so it can merge. */
export function tint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo
  g.deleteAttribute('uv')
  const c = new THREE.Color(color)
  const n = g.attributes.position.count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(a, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  g.computeVertexNormals()
  return g
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts)
  if (!g) throw new Error('geometry merge failed: mismatched attributes')
  return g
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d)
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)))
  return g.translate(x, y, z)
}

/** Square bar between two points. */
export function beam(a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, w: number, h = w) {
  const p = new THREE.Vector3(...a)
  const q = new THREE.Vector3(...b)
  const len = p.distanceTo(q)
  const g = new THREE.BoxGeometry(w, h, len)
  const m = new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, 1, 0.001))
  g.applyMatrix4(m)
  p.add(q).multiplyScalar(0.5)
  return g.translate(p.x, p.y, p.z)
}

/** Skin a list of closed rings (same point count) and cap both ends. */
export function loft(rings: THREE.Vector3Tuple[][]): THREE.BufferGeometry {
  const pos: number[] = []
  const n = rings[0].length
  const tri = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, c: THREE.Vector3Tuple) => pos.push(...a, ...b, ...c)
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const [a, b, c, d] = [rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]]
      tri(a, b, c)
      tri(a, c, d)
    }
  }
  const last = rings[rings.length - 1]
  for (let i = 1; i + 1 < n; i++) {
    tri(rings[0][0], rings[0][i + 1], rings[0][i])
    tri(last[0], last[i], last[i + 1])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

/** One station of the hull: a ring of points from the keel round the left side to the bonnet and back. */
export function ring(z: number, bottom: number, shoulder: number, top: number, wLow: number, wMid: number, wTop: number): THREE.Vector3Tuple[] {
  const mid = Math.max(bottom + 0.03, 0.06)
  const half: [number, number][] = [
    [wLow, bottom],
    [wMid, mid],
    [wMid - 0.015, shoulder],
    [wTop, top],
  ]
  return [
    ...half.map(([x, y]): THREE.Vector3Tuple => [x, y, z]),
    [0, top + 0.025, z],
    ...half.reverse().map(([x, y]): THREE.Vector3Tuple => [-x, y, z]),
  ]
}
