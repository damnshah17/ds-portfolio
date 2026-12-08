import { Color, ShaderChunk, Vector3 } from "three"

/**
 * Light and air for the sky world, in one place so the sun in the sky, the key light
 * and the haze all agree.
 */

/** Where the key light sits relative to the bird: low and to the side, golden hour. */
export const SUN_OFFSET = [62, 40, 38] as const
/** Direction to the sun (for the sky dome's sun disc). */
export const SUN_DIRECTION = new Vector3(...SUN_OFFSET).normalize()

export const sunColor = "#ffd29c"
/** Warm horizon; the distance fog fades to this. */
export const fogColor = "#f4e6d0"
/** Cooler haze that fills the drop below the islands. */
export const hazeColor = "#e3ecf3"

/** Everything that changes between the default golden hour and sunset mode. */
export type Lighting = {
  fog: string
  sun: string
  sunIntensity: number
  /** Where the sun disc sits in the sky dome (the key light keeps its direction). */
  sunDirection: Vector3
  hemiSky: string
  hemiGround: string
  hemiIntensity: number
  ambient: string
  rim: string
  rimIntensity: number
  skyTop: string
  skyMiddle: string
}

export const lighting: Record<"day" | "sunset", Lighting> = {
  day: {
    fog: fogColor, sun: sunColor, sunIntensity: 3, sunDirection: SUN_DIRECTION,
    hemiSky: "#b9d7ff", hemiGround: "#56708a", hemiIntensity: 1.05,
    ambient: "#a9c6ff", rim: "#a9d4ff", rimIntensity: 0.7,
    skyTop: "#4f9fd6", skyMiddle: "#9fd2ee",
  },
  sunset: {
    fog: "#f5b994", sun: "#ff9f62", sunIntensity: 2.4, sunDirection: new Vector3(62, 12, 38).normalize(),
    hemiSky: "#f2b9c9", hemiGround: "#4c4f7e", hemiIntensity: 0.9,
    ambient: "#c4a8ff", rim: "#ff93b4", rimIntensity: 0.95,
    skyTop: "#38508f", skyMiddle: "#c592b0",
  },
}

/** Haze starts thickening below HAZE_TOP and is (nearly) solid by HAZE_BOTTOM. */
const HAZE_TOP = -16
const HAZE_BOTTOM = -78

const haze = new Color(hazeColor)
const glsl = (n: number) => n.toFixed(4)

let patched = false

/**
 * Height fog: three's distance fog plus a layer of haze below the islands, so the
 * void underneath fades out instead of ending in hard silhouettes. Patches the
 * shared fog shader chunks once; every fogged material picks it up when it compiles.
 */
export function installHeightFog() {
  if (patched) return
  patched = true
  ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying float vFogHeight;
#endif
`
  ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  // world-space height, undoing the (rigid) view transform
  vFogHeight = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) ).y;
#endif
`
  ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying float vFogHeight;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
`
  ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  // haze below the islands (not right in front of the camera, so the bird stays crisp)
  float hazeFactor = smoothstep( ${glsl(HAZE_TOP)}, ${glsl(HAZE_BOTTOM)}, vFogHeight ) * smoothstep( 6.0, 60.0, vFogDepth ) * 0.92;
  vec3 hazeTint = vec3( ${glsl(haze.r)}, ${glsl(haze.g)}, ${glsl(haze.b)} );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, hazeTint, hazeFactor );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`
}
