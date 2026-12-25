import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { hatch } from '../src/config/cars.ts'
import { buildCockpit } from '../src/render/cockpit.ts'

test('steering left takes the top of the wheel to the left', () => {
  const { root, update } = buildCockpit(hatch)
  update(0.5, 0, 0)
  const hoop = root.children.flatMap((c) => c.children).find((c) => c.rotation.z !== 0 && c.parent!.rotation.x > 0.3)!
  // The car looks along +z, so its left is +x.
  assert.ok(new THREE.Vector3(0, 1, 0).applyEuler(hoop.rotation).x > 0.4)
})
