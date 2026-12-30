import * as THREE from 'three'
import type { MoodId } from '../config/moods.ts'
import { palette as P } from '../config/palette.ts'

/** How much of the warmth a mood takes. Snow, rain and the night stay cold: that is what they are. */
const warmth: Partial<Record<MoodId, number>> = { golden: 1, dusk: 1, coast: 1, harbour: 1, amber: 1, dawn: 0.8, sakura: 0.7, desert: 0.7, dry: 0.7, noon: 0.6, mist: 0.6, chipichipi: 0.4, overcast: 0.3 }
export const warmthOf = (mood: MoodId, night = false) => (night ? 0 : warmth[mood] ?? 0)

/** Numbers that materials share, so that the look can change while the game runs. */
export const lit = {
  /** Sun in the paint, the glass and the road, 0 = classic. */
  glint: { value: 0 },
  /** 0 dry, 1 wet: what shines on the ground. */
  wet: { value: 0 },
  /** Way to the sun, as the view keeps it. */
  sun: { value: new THREE.Vector3(0, 1, 0) },
}

/**
 * The grade: the curve the game always had, then more colour, deeper shadows and warm lights. It sits in
 * the slot three.js keeps for a tone curve of one's own, so there is no extra pass: a few sums per pixel.
 * One mood per page, so the warmth is written into the shader and costs nothing to look up.
 */
export function layGrade(warm: number) {
  const f = (v: number) => v.toFixed(6)
  const luma = [0.2126, 0.7152, 0.0722]
  // The curve ends in a matrix. More colour is a matrix as well, so the two are multiplied here and the pixel pays for one.
  const last = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]]
  const more = 1.15 + warm * 0.07
  const grey = [0, 1, 2].map((c) => luma.reduce((sum, l, r) => sum + l * last[r][c], 0))
  const out = [0, 1, 2].flatMap((c) => last.map((row) => f(grey[c] * (1 - more) + row[c] * more)))
  const own = `vec3 CustomToneMapping( vec3 color ) {
	const mat3 IN = mat3( 0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777 );
	const mat3 OUT = mat3( ${out.join(', ')} );
	vec3 v = IN * ( color * ( toneMappingExposure / 0.6 ) );
	v = clamp( OUT * ( ( v * ( v + 0.0245786 ) - 0.000090537 ) / ( v * ( 0.983729 * v + 0.4329510 ) + 0.238081 ) ), 0.0, 1.0 );
	return min( v * mix( vec3( 0.76 ), vec3( ${f(1 + warm * 0.05)}, ${f(1 + warm * 0.005)}, ${f(1 - warm * 0.13)} ), smoothstep( 0.0, 0.32, dot( v, vec3( 0.2126, 0.7152, 0.0722 ) ) ) ), 1.0 );
}`
  const chunk = THREE.ShaderChunk as Record<string, string>
  chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([\s\S]*?\n?\}\s*$/, own)
}

/**
 * The sun mirrored in something smooth: a hard spot and a soft bloom around it. Only where the sun gets to.
 * Paint without its coat of lacquer (the low tier) goes without: there the flash and the glass do the work.
 */
export const sunSpot = /* glsl */ `
#if NUM_DIR_LIGHTS > 0 && ( defined( USE_CLEARCOAT ) || ! defined( PHYSICAL ) )
{
  vec3 toSun = directionalLights[0].direction;
  vec3 seen = reflect(-normalize(vViewPosition), normalize(normal));
  float s = max(dot(seen, toSun), 0.0) * step(0.0, dot(normalize(normal), toSun));
  float s8 = s * s; s8 *= s8; s8 *= s8;
  float s64 = s8 * s8; s64 *= s64; s64 *= s64;
  outgoingLight += directionalLights[0].color * sunGlint * (s64 * s64 * s64 * 1.4 + s64 * 0.22 + s8 * s8 * 0.04);
}
#endif
`

/** What the paint reflects, painted once and kept: horizon, sky, hills, road and a bright sun. Nothing is mirrored live. */
export function bakeSky(renderer: THREE.WebGLRenderer, sunDir: THREE.Vector3, power: number, warm: number, cozy: boolean) {
  const env = new THREE.Scene()
  // By night and in the snow the old one stays: a dark sky would leave the cars without any shape.
  const own = cozy && warm > 0
  const low = own ? new THREE.Color(P.horizon).multiplyScalar(1.15) : new THREE.Color().setRGB(0.98, 0.76, 0.55)
  const top = own ? new THREE.Color(P.skyTop).multiplyScalar(0.9) : new THREE.Color().setRGB(0.3, 0.45, 0.72)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(10, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { low: { value: low }, top: { value: top }, dark: { value: own ? 0.6 : 1 } },
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 low; uniform vec3 top; uniform float dark; varying vec3 v; void main(){
        float h = normalize(v).y;
        vec3 c = mix(low, top, smoothstep(0.08, 0.6, h));
        // Hills, then the road. Without an edge to mirror, lacquer looks like chalk.
        float hill = 0.075 + 0.03 * sin(atan(v.x, v.z) * 5.0) + 0.018 * sin(atan(v.x, v.z) * 13.0);
        c = mix(vec3(0.13, 0.12, 0.13) * dark, c, smoothstep(hill - 0.03, hill + 0.03, h));
        c = mix(vec3(0.3, 0.27, 0.26) * dark, c, smoothstep(-0.5, 0.0, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
    }),
  )
  const strength = cozy ? THREE.MathUtils.clamp(power / 2.4, 0.4, 1.5) : 1
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.6, 3).multiplyScalar(strength) }))
  ball.position.copy(sunDir).multiplyScalar(8)
  env.add(sky, ball)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(env, own ? 0.02 : 0.04)
  pmrem.dispose()
  for (const m of [sky, ball]) {
    m.geometry.dispose()
    ;(m.material as THREE.Material).dispose()
  }
  return target
}
