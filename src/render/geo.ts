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
  // Keep smooth normals a loft worked out for itself; only invent them when there are none.
  if (!g.attributes.normal) g.computeVertexNormals()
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

/** Skin a list of closed rings (same point count) and cap both ends. Normals are smoothed
 * round the rings and along them, so a curved profile shades as a curve, not as facets. */
export function loft(rings: THREE.Vector3Tuple[][]): THREE.BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const n = rings[0].length
  const v = (r: number, i: number) => new THREE.Vector3(...rings[Math.min(rings.length - 1, Math.max(0, r))][(i + n) % n])
  const smooth: THREE.Vector3[][] = rings.map((ring, r) => {
    const mid = ring.reduce((a, q) => a.add(new THREE.Vector3(...q)), new THREE.Vector3()).multiplyScalar(1 / n)
    return ring.map((q, i) => {
      const round = v(r, i + 1).sub(v(r, i - 1))
      const along = v(r + 1, i).sub(v(r - 1, i))
      const normal = round.cross(along).normalize()
      return normal.dot(new THREE.Vector3(...q).sub(mid)) < 0 ? normal.negate() : normal
    })
  })
  const tri = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, c: THREE.Vector3Tuple, na: THREE.Vector3, nb: THREE.Vector3, nc: THREE.Vector3) => {
    pos.push(...a, ...b, ...c)
    nor.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z)
  }
  for (let r = 0; r + 1 < rings.length; r++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const [a, b, c, d] = [rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]]
      const [na, nb, nc, nd] = [smooth[r][i], smooth[r][j], smooth[r + 1][j], smooth[r + 1][i]]
      tri(a, b, c, na, nb, nc)
      tri(a, c, d, na, nc, nd)
    }
  }
  const last = rings[rings.length - 1]
  const cap = (ring: THREE.Vector3Tuple[], flip: boolean) => {
    const [p0, p1, p2] = flip ? [ring[0], ring[2], ring[1]] : [ring[0], ring[1], ring[2]]
    const facing = new THREE.Vector3(...p1).sub(new THREE.Vector3(...p0)).cross(new THREE.Vector3(...p2).sub(new THREE.Vector3(...p0))).normalize()
    for (let i = 1; i + 1 < n; i++) {
      const [a, b, c] = flip ? [ring[0], ring[i + 1], ring[i]] : [ring[0], ring[i], ring[i + 1]]
      tri(a, b, c, facing, facing, facing)
    }
  }
  cap(rings[0], true)
  cap(last, false)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return g
}

/** One station of the hull: a ring of points from the keel round the left side to the bonnet and back.
 * The round profile tucks the underside in, swells to the widest point low down, then curves
 * in over the shoulder to a crowned top, the way a pressed panel does. `square` keeps the old
 * four-point section for the one car that was drawn with a ruler. */
export function ring(z: number, bottom: number, shoulder: number, top: number, wLow: number, wMid: number, wTop: number, square = false): THREE.Vector3Tuple[] {
  const mid = Math.max(bottom + 0.03, 0.06)
  if (square) {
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
  const lerp = THREE.MathUtils.lerp
  const clampY = (y: number) => Math.min(top, Math.max(bottom, y))
  const half: [number, number][] = [
    [wLow * 0.68, bottom],
    [wLow, clampY(lerp(bottom, mid, 0.55))],
    [wMid, clampY(mid)],
    [wMid - 0.012, clampY(lerp(mid, shoulder, 0.55))],
    [lerp(wMid, wTop, 0.62), clampY(shoulder)],
    [wTop, top],
  ]
  // Heights must climb, even where a wheel arch has eaten most of the flank.
  for (let i = 1; i < half.length; i++) half[i][1] = Math.max(half[i][1], half[i - 1][1])
  return [
    ...half.map(([x, y]): THREE.Vector3Tuple => [x, y, z]),
    [0, top + 0.045, z],
    ...[...half].reverse().map(([x, y]): THREE.Vector3Tuple => [-x, y, z]),
  ]
}

/** A bar with rounded corners and tapered ends, for bumpers that are not planks. */
export function roundedBar(w: number, h: number, d: number, x: number, y: number, z: number) {
  const r = Math.min(h, d) * 0.42
  const corner = (cy: number, cz: number, a0: number): [number, number][] =>
    [0, 1, 2].map((k) => {
      const a = a0 + (k / 2) * (Math.PI / 2)
      return [cy + Math.sin(a) * r, cz + Math.cos(a) * r]
    })
  const profile: [number, number][] = [
    ...corner(h / 2 - r, d / 2 - r, 0),
    ...corner(h / 2 - r, -d / 2 + r, Math.PI / 2),
    ...corner(-h / 2 + r, -d / 2 + r, Math.PI),
    ...corner(-h / 2 + r, d / 2 - r, Math.PI * 1.5),
  ]
  const at = (px: number, shrink: number): THREE.Vector3Tuple[] => profile.map(([py, pz]) => [x + px, y + py * shrink, z + pz * shrink])
  return loft([at(-w / 2, 0.72), at(-w / 2 + r * 1.6, 1), at(w / 2 - r * 1.6, 1), at(w / 2, 0.72)])
}

/** A squashed sphere: mirror housings and other small soft things. */
export function blob(sx: number, sy: number, sz: number, x: number, y: number, z: number) {
  const g = new THREE.SphereGeometry(0.5, 10, 8)
  g.scale(sx, sy, sz)
  return g.translate(x, y, z)
}
