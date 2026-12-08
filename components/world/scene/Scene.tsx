"use client"

import { useEffect, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing"
import type { DirectionalLight } from "three"

import { Clouds, SkyDome } from "@/components/world/scene/Sky"
import { CloudSea } from "@/components/world/scene/CloudSea"
import { Skyways } from "@/components/world/scene/Skyways"
import { Balloon, PaperPlanes } from "@/components/world/scene/Events"
import { Flight, shadowFocus } from "@/components/world/scene/Flight"
import { Islands } from "@/components/world/scene/Islands"
import { Race } from "@/components/world/scene/Race"
import { Effects } from "@/components/world/scene/Effects"
import { GoldenFeathers } from "@/components/world/scene/GoldenFeathers"
import { PhotoMode } from "@/components/world/scene/PhotoMode"
import { useWorld } from "@/components/world/store"
import { quality } from "@/components/world/quality"
import { installHeightFog, lighting, SUN_OFFSET } from "@/components/world/scene/atmosphere"
import { useSunset } from "@/components/world/sunset"

/** postprocessing's ToneMappingMode.ACES_FILMIC: the same curve the renderer uses on Low. */
const ACES_FILMIC = 6

// before any material compiles: haze below the islands, on top of the distance fog
installHeightFog()


/** Half-size of the shadow camera: shadows are drawn this far round the bird. */
const SHADOW_EXTENT = 30

/**
 * Key light that travels with the bird, so its shadow map stays crisp nearby.
 * Shadows re-render every frame while the bird moves; standing still, a few times
 * a second is plenty for the slow things (spinning shapes, swaying trees).
 */
function Sun({ mapSize, color, intensity }: { mapSize: number; color: string; intensity: number }) {
  const light = useRef<DirectionalLight>(null)
  const last = useRef({ x: Infinity, y: Infinity, z: Infinity, frame: 0 })
  useEffect(() => {
    // the target must be in the scene graph for its matrix to update
    const sun = light.current
    if (sun) sun.parent?.add(sun.target)
  }, [])
  useFrame(({ gl }) => {
    const sun = light.current
    if (!sun) return
    // this canvas decides when shadows re-render (below), not three on every frame
    gl.shadowMap.autoUpdate = false
    // snap the light to shadow-map texels so the shadows don't shimmer as it follows
    const texel = (SHADOW_EXTENT * 2) / mapSize
    const x = Math.round(shadowFocus.x / texel) * texel
    const y = Math.round(shadowFocus.y / texel) * texel
    const z = Math.round(shadowFocus.z / texel) * texel
    sun.position.set(x + SUN_OFFSET[0], y + SUN_OFFSET[1], z + SUN_OFFSET[2])
    sun.target.position.set(x, y, z)
    const seen = last.current
    seen.frame++
    const moved = x !== seen.x || y !== seen.y || z !== seen.z
    if (moved || seen.frame % 4 === 0) gl.shadowMap.needsUpdate = true
    seen.x = x
    seen.y = y
    seen.z = z
  })
  return (
    <directionalLight
      ref={light}
      castShadow
      intensity={intensity}
      color={color}
      shadow-mapSize={[mapSize, mapSize]}
      shadow-camera-left={-SHADOW_EXTENT}
      shadow-camera-right={SHADOW_EXTENT}
      shadow-camera-top={SHADOW_EXTENT}
      shadow-camera-bottom={-SHADOW_EXTENT}
      shadow-camera-near={1}
      shadow-camera-far={180}
      shadow-bias={-0.0004}
      shadow-normalBias={0.03}
    />
  )
}

/**
 * Watches the frame rate once things have settled; if the auto-picked High preset
 * can't hold ~40 FPS, it steps down to Low (a visitor's own choice is left alone).
 */
function FrameWatch() {
  // starts in the red so the first few seconds (shader compiles, loading) don't count
  const stats = useRef({ time: -3, frames: 0, slow: 0 })
  useEffect(() => {
    // a hidden tab crawls at ~1 FPS: that's the browser throttling, not the GPU
    const reset = () => {
      stats.current.time = -1
      stats.current.frames = 0
      stats.current.slow = 0
    }
    document.addEventListener("visibilitychange", reset)
    return () => document.removeEventListener("visibilitychange", reset)
  }, [])
  useFrame((_, delta) => {
    const s = stats.current
    if (document.hidden || delta > 0.25) {
      // hidden, or a stall (tab switch, GC, alt-tab): throw the window away
      s.time = -1
      s.frames = 0
      s.slow = 0
      return
    }
    s.time += delta
    s.frames++
    if (s.time < 0) { s.frames = 0; return }
    if (s.time < 2) return
    const fps = s.frames / s.time
    s.time = 0
    s.frames = 0
    s.slow = fps < 40 ? s.slow + 1 : 0
    // only when it really stays slow: five two-second windows in a row (10 s)
    if (s.slow >= 5) quality.downgrade()
  })
  return null
}

type SceneProps = {
  mode?: "world" | "preview"
  reducedMotion?: boolean
  /** Screen-space ambient occlusion + SMAA; desktop only. */
  effects?: boolean
}

export function Scene({ mode = "world", reducedMotion = false, effects = false }: SceneProps) {
  const preview = mode === "preview"
  const photo = useWorld((state) => state.photo) && !preview
  const dusk = useSunset() && !preview
  const light = lighting[dusk ? "sunset" : "day"]
  return (
    <>
      <fog key={light.fog} attach="fog" args={[light.fog, preview ? 60 : 110, preview ? 260 : 430]} />
      {/* golden hour: a warm low sun, with cool sky light filling the shadows blue (pinker at sunset) */}
      <hemisphereLight args={[light.hemiSky, light.hemiGround, light.hemiIntensity]} key={`hemi-${dusk}`} />
      <ambientLight intensity={dusk ? 0.12 : 0.1} color={light.ambient} />
      {/* rim light from behind separates shapes from the sky */}
      <directionalLight position={[-40, 24, -50]} intensity={light.rimIntensity} color={light.rim} />
      <Sun mapSize={preview ? 1024 : effects ? 2048 : 1024} color={light.sun} intensity={light.sunIntensity} />
      {effects && !preview && <FrameWatch />}
      <SkyDome sunset={dusk} />
      <Clouds />
      {!preview && <CloudSea calm={reducedMotion} />}
      {!preview && <Skyways calm={reducedMotion} />}
      {!preview && <Balloon calm={reducedMotion} />}
      {!preview && <PaperPlanes calm={reducedMotion} />}
      <Islands labels={!preview} calm={reducedMotion} life={!preview} />
      <Flight mode={mode} reducedMotion={reducedMotion} />
      {!preview && <Race />}
      {!preview && <GoldenFeathers />}
      {photo && <PhotoMode manualRender={!effects} />}
      {!preview && <Effects reducedMotion={reducedMotion} />}
      {effects && !preview && (
        <EffectComposer multisampling={0}>
          <N8AO halfRes quality="medium" aoRadius={2.2} distanceFalloff={1.2} intensity={1.8} color="#1b3346" />
          {/* only the bright, emissive things (gold rings, glowing monuments, lanterns, the sun) bloom */}
          <Bloom mipmapBlur luminanceThreshold={1.5} luminanceSmoothing={0.3} intensity={0.75} />
          <ToneMapping mode={ACES_FILMIC} />
          <SMAA />
          <Vignette offset={0.32} darkness={0.34} />
        </EffectComposer>
      )}
    </>
  )
}
