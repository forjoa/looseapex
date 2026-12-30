import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { moods, type MoodId } from '../src/config/moods.ts'
import { Glint } from '../src/render/glint.ts'
import { layGrade, sunSpot, warmthOf } from '../src/render/look.ts'
import { loadSettings } from '../src/settings.ts'

test('a night is never warmed, whatever its mood', () => {
  for (const mood of Object.keys(moods) as MoodId[]) {
    assert.equal(warmthOf(mood, true), 0)
    const warm = warmthOf(mood)
    assert.ok(warm >= 0 && warm <= 1, mood)
  }
  assert.equal(warmthOf('golden'), 1)
})

test('the grade takes the slot three.js keeps for it, however often it is laid', () => {
  const chunk = () => THREE.ShaderChunk.tonemapping_pars_fragment
  layGrade(1)
  const golden = chunk()
  layGrade(0)
  assert.notEqual(chunk(), golden)
  layGrade(1)
  assert.equal(chunk(), golden)
  assert.equal(golden.match(/vec3 CustomToneMapping\(/g)?.length, 1)
  assert.match(golden, /vec3 ACESFilmicToneMapping\(/)
  // Grey stays grey in the matrix, and every channel ends at the same white.
  const n = golden.match(/OUT = mat3\( ([^)]+) \)/)![1].split(',').map(Number)
  const white = [0, 1, 2].map((r) => n[r] + n[r + 3] + n[r + 6])
  for (const v of white) assert.ok(Math.abs(v - 1) < 0.02, String(white))
})

test('the light is a setting, and cozy unless the player says otherwise', () => {
  assert.equal(loadSettings().look, 'cozy')
  assert.match(sunSpot, /sunGlint/)
})

test('the paint flashes towards the sun, and not from behind it, in the dark or on classic', () => {
  const g = new Glint()
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshPhysicalMaterial())
  g.wear(body)
  const cam = new THREE.PerspectiveCamera()
  const sun = new THREE.Vector3(1, 0.6, 0).normalize()
  const look = (x: number, y: number, z: number, strength: number) => {
    cam.position.set(x, y, z)
    cam.updateMatrixWorld()
    for (let i = 0; i < 40; i++) g.update(cam, sun, new THREE.Color('white'), strength)
    return g.mesh.visible
  }
  assert.ok(look(0, 1, 8, 1))
  // Half way between the eye and the sun, on the skin of the ball.
  const half = new THREE.Vector3(0, 1, 8).normalize().add(sun).normalize()
  assert.ok(g.mesh.position.clone().normalize().dot(half) > 0.97, g.mesh.position.toArray().join())
  assert.ok(!look(0, 1, 8, 0))
})
