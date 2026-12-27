import * as THREE from 'three'

const SIZE = 128
let grain: THREE.DataTexture | undefined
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
    shader.uniforms.grain = { value: (grain ??= makeGrain()) }
    shader.uniforms.detail = groundDetail
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGround;
uniform sampler2D grain;
uniform float detail;
// Value noise in one lookup: the texture holds the corners, its filter does the mixing.
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  return texture2D(grain, (i + 0.5 + f * f * (3.0 - 2.0 * f)) / 128.0).r;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float d = length(vViewPosition);
  float close = (1.0 - smoothstep(18.0, 75.0, d)) * detail;
  if (close > 0.0) {
    float patches = vnoise(vGround.xz * 0.55);
    float grit = vnoise(vGround.xz * 1.7 + 31.0);
    float dark = smoothstep(0.62, 0.70, patches) * 0.55 + smoothstep(0.72, 0.80, grit) * 0.7;
    float light = smoothstep(0.30, 0.22, patches) * 0.35 + smoothstep(0.24, 0.16, grit) * 0.55;
    diffuseColor.rgb *= 1.0 + (light - dark) * close * 0.3;
    float micro = vnoise(vGround.xz * 4.3 + 57.0);
    diffuseColor.rgb *= 1.0 + (micro - 0.5) * close * 0.16;
    float lum = dot(diffuseColor.rgb, vec3(0.333));
    float graze = pow(1.0 - clamp(abs(normalize(vViewPosition).y), 0.0, 1.0), 3.0);
    diffuseColor.rgb += vec3(0.45, 0.52, 0.62) * smoothstep(0.42, 0.18, lum) * graze * close * 0.35;
    float cell = vnoise(floor(vGround.xz * 6.0) + floor(vViewPosition.xz * 0.35));
    diffuseColor.rgb += step(0.965, cell) * smoothstep(0.55, 0.8, lum) * close * 0.5;
  }
}`)
  }
}
