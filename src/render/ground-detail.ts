import type * as THREE from 'three'

/**
 * Patches, stains and stones painted on the ground in the fragment shader. Flat colour gives
 * the eye nothing to follow, so 100 km/h looks like parking. The marks are one to three
 * metres long: smaller ones would jump further than their own size each frame and flicker.
 */
export function addGroundDetail(material: THREE.Material, strength: number) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vGround;
float hash21(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float d = length(vViewPosition);
  float close = 1.0 - smoothstep(18.0, 75.0, d);
  if (close > 0.0) {
    float patches = vnoise(vGround.xz * 0.55);
    float grit = vnoise(vGround.xz * 1.7 + 31.0);
    float dark = smoothstep(0.62, 0.70, patches) * 0.55 + smoothstep(0.72, 0.80, grit) * 0.7;
    float light = smoothstep(0.30, 0.22, patches) * 0.35 + smoothstep(0.24, 0.16, grit) * 0.55;
    diffuseColor.rgb *= 1.0 + (light - dark) * close * ${strength.toFixed(3)};
  }
}`)
  }
}
