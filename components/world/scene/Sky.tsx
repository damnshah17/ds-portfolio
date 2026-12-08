"use client"

import { useEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { BackSide, Color, Object3D, type InstancedMesh, type Mesh } from "three"

import { seeded } from "@/components/world/scene/lowpoly"
import { fogColor, hazeColor, lighting, SUN_DIRECTION, sunColor } from "@/components/world/scene/atmosphere"
import { flightInfo, slipstream } from "@/components/world/fx"
import { birdPosition } from "@/components/world/scene/Flight"
import { race } from "@/components/world/race"

export { fogColor } from "@/components/world/scene/atmosphere"

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 top;
  uniform vec3 middle;
  uniform vec3 horizon;
  uniform vec3 bottom;
  uniform vec3 sunDirection;
  uniform vec3 sunColor;
  varying vec3 vDirection;
  void main() {
    vec3 direction = normalize(vDirection);
    float h = direction.y;
    vec3 color = h > 0.0
      ? mix(mix(horizon, middle, smoothstep(0.0, 0.25, h)), top, smoothstep(0.25, 0.9, h))
      : mix(horizon, bottom, smoothstep(0.0, -0.35, h));
    // the sun: a bright disc, a warm halo, and a wide glow that warms that side of the sky
    float d = max(dot(direction, sunDirection), 0.0);
    color += sunColor * (smoothstep(0.9975, 0.9988, d) * 2.4 + pow(d, 180.0) * 0.55 + pow(d, 12.0) * 0.16);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

/** Gradient dome that follows the camera so it never gets closer. Warms right up for sunset. */
export function SkyDome({ sunset = false }: { sunset?: boolean }) {
  const mesh = useRef<Mesh>(null)
  const uniforms = useMemo(() => ({
    top: { value: new Color("#4f9fd6") },
    middle: { value: new Color("#9fd2ee") },
    horizon: { value: new Color(fogColor) },
    bottom: { value: new Color(hazeColor) },
    sunDirection: { value: SUN_DIRECTION.clone() },
    sunColor: { value: new Color(sunColor) },
  }), [])
  useEffect(() => {
    const light = lighting[sunset ? "sunset" : "day"]
    uniforms.top.value.set(light.skyTop)
    uniforms.middle.value.set(light.skyMiddle)
    uniforms.horizon.value.set(light.fog)
    uniforms.sunDirection.value.copy(light.sunDirection)
    uniforms.sunColor.value.set(light.sun)
  }, [sunset, uniforms])
  useFrame(({ camera }) => {
    mesh.current?.position.copy(camera.position)
  })
  return (
    <mesh ref={mesh} renderOrder={-1}>
      <sphereGeometry args={[560, 32, 16]} />
      <shaderMaterial side={BackSide} depthWrite={false} fog={false} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} />
    </mesh>
  )
}

/**
 * Clouds thin out as the camera reaches them, so flying through one is a soft
 * white-out rather than clipping into a hard shell.
 */
export function fadeNearCamera(shader: { vertexShader: string; fragmentShader: string }) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying float vCameraDistance;")
    .replace("#include <project_vertex>", "#include <project_vertex>\nvCameraDistance = length(mvPosition.xyz);")
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vCameraDistance;")
    // ACES greyed the clouds: they skip it on Low (clipping to white) and on High the
    // composer's ACES pass maps 1.4 to near-white. 1.4 stays under the bloom threshold (1.5).
    .replace("#include <dithering_fragment>", "#include <dithering_fragment>\ngl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.4));\ngl_FragColor.a *= smoothstep(3.0, 16.0, vCameraDistance);")
}

type Cloud = { x: number; y: number; z: number; speed: number; scale: number; puffs: [number, number, number, number][] }

const clouds: Cloud[] = (() => {
  const random = seeded(42)
  return Array.from({ length: 30 }, (_, i) => {
    const angle = random() * Math.PI * 2
    const distance = 40 + random() * 170
    const below = i % 3 === 0
    return {
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance,
      y: below ? -26 - random() * 18 : 22 + random() * 34,
      speed: 0.6 + random() * 1.2,
      scale: 2 + random() * 2.8,
      puffs: Array.from({ length: 3 + Math.floor(random() * 3) }, (_, p) => [
        (p - 1.5) * 1.3 + random() * 0.6,
        random() * 0.6,
        (random() - 0.5) * 1.4,
        0.9 + random() * 0.7,
      ]),
    }
  })
})()
const puffCount = clouds.reduce((total, cloud) => total + cloud.puffs.length, 0)

/** Every puff of every cloud in one instanced mesh, drifting slowly east. */
export function Clouds() {
  const mesh = useRef<InstancedMesh>(null)
  const drift = useRef(clouds.map((cloud) => cloud.x))
  const lastGust = useRef(-10)
  const dummy = useMemo(() => new Object3D(), [])

  useFrame(({ clock }, delta) => {
    const instanced = mesh.current
    if (!instanced) return
    const dt = Math.min(delta, 0.05)
    // a cloud only gives you a boost mid-race; in free flight it's just weather
    const flying = flightInfo.active && !flightInfo.grounded && race.getState()?.status === "running"
    let i = 0
    clouds.forEach((cloud, c) => {
      let x = drift.current[c] + cloud.speed * dt
      if (x > 230) x = -230
      drift.current[c] = x
      for (const [px, py, pz, ps] of cloud.puffs) {
        dummy.position.set(x + px * cloud.scale, cloud.y + py * cloud.scale, cloud.z + pz * cloud.scale)
        dummy.scale.setScalar(ps * cloud.scale)
        // flying through a puff: catch its slipstream
        if (flying && clock.elapsedTime - lastGust.current > 2.5 && dummy.position.distanceTo(birdPosition) < ps * cloud.scale * 0.9) {
          lastGust.current = clock.elapsedTime
          slipstream.pending = true
        }
        dummy.updateMatrix()
        instanced.setMatrixAt(i++, dummy.matrix)
      }
    })
    instanced.instanceMatrix.needsUpdate = true
  })

  return (
    // clouds roam the whole sky: skip the bounding-sphere cull rather than recompute it every frame
    <instancedMesh ref={mesh} args={[undefined, undefined, puffCount]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial
        color="#fbfcff"
        emissive="#e4ecf8"
        emissiveIntensity={0.42}
        flatShading
        roughness={1}
        transparent
        toneMapped={false}
        onBeforeCompile={fadeNearCamera}
      />
    </instancedMesh>
  )
}
