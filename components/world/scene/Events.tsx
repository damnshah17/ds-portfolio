"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { AdditiveBlending, DoubleSide, ShaderMaterial, Vector3, type Group } from "three"

import { islandById, palette } from "@/components/world/islands"
import { Flat } from "@/components/world/scene/lowpoly"

/* ---------- a hot-air balloon drifting round the world ---------- */

const BALLOON_ORBIT = 135

/** A striped balloon on a slow lap round all the islands (about six minutes a lap). */
export function Balloon({ calm }: { calm: boolean }) {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => {
    const g = group.current
    if (!g) return
    const t = calm ? 40 : clock.elapsedTime
    const a = t * 0.017 + 1.2
    g.position.set(Math.cos(a) * BALLOON_ORBIT, 34 + Math.sin(t * 0.21) * 3, Math.sin(a) * BALLOON_ORBIT)
    g.rotation.y = -a
  })
  return (
    <group ref={group}>
      {/* envelope, in panels: alternating colours round the middle */}
      <mesh castShadow position={[0, 5.2, 0]} scale={[1, 1.18, 1]}>
        <icosahedronGeometry args={[3.6, 1]} />
        <Flat color={palette.pink} outline />
      </mesh>
      <mesh position={[0, 5.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.55, 0.42, 5, 14]} />
        <Flat color={palette.gold} />
      </mesh>
      <mesh position={[0, 1.9, 0]}>
        <cylinderGeometry args={[1.5, 0.7, 1.4, 8, 1, true]} />
        <Flat color={palette.cream} />
      </mesh>
      {/* ropes and basket */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x * 0.55, 0.45, z * 0.55]}>
          <cylinderGeometry args={[0.03, 0.03, 1.6, 3]} />
          <Flat color="#5e3d22" />
        </mesh>
      ))}
      <mesh castShadow position={[0, -0.6, 0]}>
        <boxGeometry args={[1.4, 0.8, 1.4]} />
        <Flat color="#8a5a33" outline />
      </mesh>
    </group>
  )
}

/* ---------- paper planes looping round the Work island ---------- */

const planes = [
  { radius: 12, height: 13, speed: 0.55, phase: 0, loop: 0.9 },
  { radius: 16, height: 17, speed: -0.42, phase: 2.1, loop: 0.6 },
  { radius: 9, height: 20, speed: 0.7, phase: 4.2, loop: 1.2 },
]
const aim = new Vector3()

function planeAt(index: number, t: number, out: Vector3) {
  const { position: [ix, iy, iz] } = islandById.work
  const p = planes[index]
  const a = t * p.speed + p.phase
  // a lap with a lazy swoop up and down: twice a lap they rise into a loop-ish arc
  return out.set(ix + Math.cos(a) * p.radius, iy + p.height + Math.sin(a * 2) * 2.5 * p.loop, iz + Math.sin(a) * p.radius)
}

/** Three paper planes on lazy laps round Work. */
export function PaperPlanes({ calm }: { calm: boolean }) {
  const refs = useRef<(Group | null)[]>([])
  useFrame(({ clock }) => {
    const t = calm ? 10 : clock.elapsedTime
    refs.current.forEach((plane, i) => {
      if (!plane) return
      planeAt(i, t, plane.position)
      plane.lookAt(planeAt(i, t + 0.15, aim))
    })
  })
  return (
    <>
      {planes.map((_, i) => (
        <group key={i} ref={(node) => { refs.current[i] = node }}>
          {/* a dart: modelled pointing along +z, as lookAt expects */}
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.22]}>
            <coneGeometry args={[0.55, 1.5, 3]} />
            <Flat color="#fbf7ec" outline />
          </mesh>
        </group>
      ))}
    </>
  )
}

/* ---------- a rainbow in the Hub waterfall's spray ---------- */

const rainbowMaterial = new ShaderMaterial({
  vertexShader: /* glsl */ `
    varying vec2 vLocal;
    void main() {
      vLocal = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vLocal;
    vec3 hue(float h) {
      return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    }
    void main() {
      float r = length(vLocal);
      float band = clamp((r - 5.4) / 1.8, 0.0, 1.0);
      // red outside, violet inside; soft edges, fading out where it meets the spray
      float edge = smoothstep(0.0, 0.15, band) * smoothstep(1.0, 0.85, band);
      float foot = smoothstep(0.0, 2.5, vLocal.y);
      gl_FragColor = vec4(hue(0.78 * (1.0 - band)), 0.28 * edge * foot);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  side: DoubleSide,
})

/** In the waterfall's local frame: an arc standing in the spray at the bottom. */
export function Rainbow() {
  return (
    <mesh position={[0, -17.5, 3.2]} material={rainbowMaterial}>
      <ringGeometry args={[5.4, 7.2, 48, 1, 0, Math.PI]} />
    </mesh>
  )
}
