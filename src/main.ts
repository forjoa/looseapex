import * as THREE from 'three'
import RAPIER from '@dimforge/rapier3d-compat'

// Step 1: prove the toolchain. A rapier body falls, three draws it.
await RAPIER.init()
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
world.createCollider(RAPIER.ColliderDesc.cuboid(20, 0.1, 20))
const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0))
world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5).setRestitution(0.6), body)

const canvas = document.querySelector<HTMLCanvasElement>('#view')!
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
const scene = new THREE.Scene()
scene.background = new THREE.Color('#f0b98a')
scene.add(new THREE.HemisphereLight('#ffe0c0', '#5a5070', 3))
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200)
camera.position.set(4, 4, 8)
camera.lookAt(0, 1, 0)
const box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ color: '#ff5a2c' }))
const floor = new THREE.Mesh(new THREE.BoxGeometry(40, 0.2, 40), new THREE.MeshLambertMaterial({ color: '#7d8a58' }))
scene.add(box, floor)

renderer.setAnimationLoop(() => {
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  world.step()
  box.position.copy(body.translation())
  box.quaternion.copy(body.rotation())
  renderer.render(scene, camera)
})
