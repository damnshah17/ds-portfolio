"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { AdditiveBlending, CatmullRomCurve3, DoubleSide, ShaderMaterial, TubeGeometry, Vector3 } from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { islandById, type IslandId } from "@/components/world/islands"
import { flightInfo, tailwind } from "@/components/world/fx"
import { race } from "@/components/world/race"
import { sound } from "@/components/world/audio"
import { birdPosition } from "@/components/world/scene/Flight"

/**
 * Sky highways: faint wind-current ribbons between the islands. Ride one (fly along it,
 * either way) for a gentle tailwind; they also show the way from island to island.
 * All of them are one merged mesh and one draw call.
 */
const routes: [IslandId, IslandId][] = [
  ["hub", "work"],
  ["hub", "journey"],
  ["hub", "sidequests"],
  ["hub", "postoffice"],
  ["work", "postoffice"],
  ["postoffice", "sidequests"],
  ["sidequests", "journey"],
]
const RIDE_RADIUS = 3.2
const SAMPLES = 90

function curveBetween(a: IslandId, b: IslandId) {
  const from = islandById[a]
  const to = islandById[b]
  const start = new Vector3(...from.position)
  const end = new Vector3(...to.position)
  const across = end.clone().sub(start).setY(0).normalize()
  // leave from the rim, a little above the grass, arc up in the middle, arrive at the far rim
  const p0 = start.clone().addScaledVector(across, from.radius + 3).setY(from.position[1] + 9)
  const p2 = end.clone().addScaledVector(across, -(to.radius + 3)).setY(to.position[1] + 9)
  const mid = p0.clone().lerp(p2, 0.5)
  mid.y += 7
  const side = new Vector3(-across.z, 0, across.x).multiplyScalar(6)
  return new CatmullRomCurve3([p0, p0.clone().lerp(mid, 0.5).add(side), mid, mid.clone().lerp(p2, 0.5).sub(side), p2])
}

const curves = routes.map(([a, b]) => curveBetween(a, b))
/** Sampled points and directions, for the "am I riding one?" check. */
const samples = curves.map((curve) => Array.from({ length: SAMPLES + 1 }, (_, i) => ({
  point: curve.getPointAt(i / SAMPLES),
  tangent: curve.getTangentAt(i / SAMPLES),
})))

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const fragmentShader = /* glsl */ `
  uniform float time;
  varying vec2 vUv;
  void main() {
    // streaks flowing along the ribbon, fading in at both ends
    float streak = smoothstep(0.55, 1.0, fract(vUv.x * 26.0 - time * 0.45));
    float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    float alpha = (0.07 + streak * 0.32) * ends;
    gl_FragColor = vec4(vec3(0.92, 0.98, 1.0), alpha);
  }
`

const material = new ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
})

export function Skyways({ calm }: { calm: boolean }) {
  const riding = useRef(false)
  const geometry = useMemo(() => mergeGeometries(curves.map((curve) => new TubeGeometry(curve, 80, 0.55, 5, false))), [])

  useFrame((_, delta) => {
    if (!calm) material.uniforms.time.value += Math.min(delta, 0.05)
    // riding one? close to a ribbon and flying roughly along it (either way)
    let amount = 0
    if (flightInfo.active && !flightInfo.grounded && race.getState() === null) {
      const fx = -Math.sin(flightInfo.heading)
      const fz = -Math.cos(flightInfo.heading)
      for (const route of samples) {
        for (const { point, tangent } of route) {
          const d = point.distanceTo(birdPosition)
          if (d > RIDE_RADIUS) continue
          const along = Math.abs(fx * tangent.x + fz * tangent.z)
          if (along > 0.55) amount = Math.max(amount, (1 - d / RIDE_RADIUS) * 0.5 + 0.5)
        }
      }
    }
    tailwind.amount = amount
    if (amount > 0 && !riding.current) sound.whoosh()
    riding.current = amount > 0
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
