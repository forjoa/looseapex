import * as THREE from 'three'
import { lit } from './look.ts'

const SIZE = 128
let kept: THREE.DataTexture | undefined
/** One small texture of chance for the whole game: the ground reads it, and the clouds. */
export const grain = () => (kept ??= makeGrain())
/** Random corners for the noise. Working them out per pixel was a third of the frame on weak GPUs. */
function makeGrain() {
  const fract = (v: number) => v - Math.floor(v)
  const data = new Uint8Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const [a, b] = [fract(x * 0.1031), fract(y * 0.103)]
      const d = a * (b + 33.33) + b * (a + 33.33)
      data[y * SIZE + x] = fract((a + b + 2 * d) * (a + d)) * 255
    }
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RedFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** Shared by every ground material: quality tiers turn the detail down, never off the road. */
export const groundDetail = { value: 1 }

/**
 * The twelve words, ground edition, in one fragment hook: procedural noise patches,
 * grit and micro grain (white paper becomes snow, dirt, asphalt), pressed-in darkening
 * in the hollows (fake occlusion), a grazing-angle sheen on dark wet-looking ground
 * (roughness: ice and wet asphalt shine, rubber and dirt do not), and view-dependent
 * glints on bright snow (the cheap subsurface sparkle). Flat colour gives the eye
 * nothing to follow, so 100 km/h looks like parking; the marks stay one to three metres
 * long, smaller ones would flicker. Close range only, four lookups, one strength for
 * all materials so three shares the program between them.
 */
export function addGroundDetail(material: THREE.Material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain() }
    shader.uniforms.detail = groundDetail
    shader.uniforms.sunGlint = lit.glint
    shader.uniforms.wet = lit.wet
    shader.uniforms.sunAt = lit.sun
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vGround;\nuniform vec3 sunAt;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  // How the view, mirrored in flat ground, lines up with the sun. It is linear until divided by the distance, so a corner can work it out.
  vec3 to = position - cameraPosition;
  vGround = vec4(position, to.x * sunAt.x - to.y * sunAt.y + to.z * sunAt.z);
}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vGround;
uniform sampler2D grain;
uniform float detail;
uniform float sunGlint;
uniform float wet;
// Value noise in one lookup: the texture holds the corners, its filter does the mixing.
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  return texture2D(grain, (i + 0.5 + f * f * (3.0 - 2.0 * f)) / 128.0).r;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float away = length(vViewPosition);
{
  float close = (1.0 - smoothstep(18.0, 75.0, away)) * detail;
  if (close > 0.0) {
    float patches = vnoise(vGround.xz * 0.55);
    float grit = vnoise(vGround.xz * 1.7 + 31.0);
    float dark = smoothstep(0.62, 0.70, patches) * 0.55 + smoothstep(0.72, 0.80, grit) * 0.7;
    float light = smoothstep(0.30, 0.22, patches) * 0.35 + smoothstep(0.24, 0.16, grit) * 0.55;
    diffuseColor.rgb *= 1.0 + (light - dark) * close * 0.3;
    // The finest grain is five parts in a hundred of light: weak machines keep the time instead.
    if (detail > 0.7) diffuseColor.rgb *= 1.0 + (vnoise(vGround.xz * 4.3 + 57.0) - 0.5) * close * 0.16;
    float lum = dot(diffuseColor.rgb, vec3(0.333));
    float graze = 1.0 - min(abs(vViewPosition.y) / away, 1.0);
    graze *= graze * graze;
    diffuseColor.rgb += mix(vec3(0.45, 0.52, 0.62), vec3(0.42, 0.40, 0.38) * (0.4 + wet), sunGlint) * smoothstep(0.42, 0.18, lum) * graze * close * 0.35;
    // Only snow sparkles: nothing else is this bright.
    if (lum > 0.55) diffuseColor.rgb += step(0.965, vnoise(floor(vGround.xz * 6.0) + floor(vViewPosition.xz * 0.35))) * smoothstep(0.55, 0.8, lum) * close * 0.5;
  }
}`)
      // Low sun on dark ground: a warm streak towards it, wide and faint when dry, bright when wet.
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
{
  float s = vGround.w / away * sunGlint;
  if (s > 0.7) {
    s *= s; s *= s; s *= s;
    outgoingLight += directionalLights[0].color * (smoothstep(0.42, 0.16, dot(diffuseColor.rgb, vec3(0.333))) * (s * 0.012 + s * s * s * (0.024 + 0.45 * wet)));
  }
}
#endif
#include <opaque_fragment>`)
  }
}
