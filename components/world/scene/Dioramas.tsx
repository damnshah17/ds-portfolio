"use client"

import type { ReactNode, RefObject } from "react"
import type { Mesh } from "three"

import { palette } from "@/components/world/islands"
import { Flat } from "@/components/world/scene/lowpoly"

/**
 * Little scenes that float over the Work pedestals, one per featured project.
 * Each is about 1.6 units across, centred on its group's origin, and hands one
 * mesh (`glow`) back so the monument can light it up when the bird comes close.
 */

type DioramaProps = { accent: string; glow: RefObject<Mesh | null> }

const ink = "#24333c"
const card = "#c89b62"

/** Watson Tech Talent: a job board of micro-internship postings, with a briefcase on top. */
function JobBoard({ accent, glow }: DioramaProps) {
  return (
    <group position={[0, -0.15, 0]}>
      <mesh castShadow>
        <boxGeometry args={[1.25, 0.9, 0.08]} />
        <Flat color="#9a6b43" outline />
      </mesh>
      {[-1, 1].map((side) =>
        [[-0.35, 0.15, palette.cream], [0.05, 0.12, palette.lime], [0.38, 0.18, accent], [-0.15, -0.2, palette.sky], [0.3, -0.2, palette.cream]].map(([x, y, color], i) => (
          <mesh key={`${side}${i}`} position={[x as number, y as number, side * 0.05]} rotation={[0, 0, ((i % 3) - 1) * 0.08]}>
            <boxGeometry args={[0.26, 0.3, 0.02]} />
            <Flat color={color as string} />
          </mesh>
        )),
      )}
      <group position={[0, 0.66, 0]}>
        <mesh ref={glow} castShadow>
          <boxGeometry args={[0.5, 0.36, 0.18]} />
          <Flat color={accent} emissive={accent} emissiveIntensity={0.15} outline />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <torusGeometry args={[0.1, 0.03, 4, 8, Math.PI]} />
          <Flat color={ink} />
        </mesh>
      </group>
    </group>
  )
}

/** Schrödinger's Human: a cardboard box, flaps open, with two chat bubbles rising out of it. */
function ChatBox({ accent, glow }: DioramaProps) {
  return (
    <group position={[0, -0.35, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.75, 0.55, 0.75]} />
        <Flat color={card} outline />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.47, 0.3, 0]} rotation={[0, 0, side * -0.7]}>
          <boxGeometry args={[0.3, 0.03, 0.74]} />
          <Flat color={card} outline />
        </mesh>
      ))}
      {/* a human says something... */}
      <group position={[-0.28, 0.95, 0]}>
        <mesh castShadow scale={[0.5, 0.34, 0.16]}>
          <icosahedronGeometry args={[1, 1]} />
          <Flat color={palette.cream} outline />
        </mesh>
        <mesh position={[0.15, -0.36, 0]} rotation={[0, 0, 0.5]}>
          <coneGeometry args={[0.08, 0.2, 4]} />
          <Flat color={palette.cream} />
        </mesh>
        {[-0.18, 0, 0.18].map((x) => (
          <mesh key={x} position={[x, 0, 0.16]}>
            <icosahedronGeometry args={[0.05, 0]} />
            <Flat color={ink} />
          </mesh>
        ))}
      </group>
      {/* ...or was it an AI? */}
      <group position={[0.3, 1.45, 0]}>
        <mesh ref={glow} castShadow scale={[0.42, 0.3, 0.15]}>
          <icosahedronGeometry args={[1, 1]} />
          <Flat color={accent} emissive={accent} emissiveIntensity={0.15} outline />
        </mesh>
        <mesh position={[-0.14, -0.32, 0]} rotation={[0, 0, -0.5]}>
          <coneGeometry args={[0.07, 0.18, 4]} />
          <Flat color={accent} />
        </mesh>
      </group>
    </group>
  )
}

/** GameVault: a chunky game cartridge with a glowing label. */
function Cartridge({ accent, glow }: DioramaProps) {
  return (
    <group rotation={[0, 0, 0.12]}>
      <mesh castShadow>
        <boxGeometry args={[0.85, 1.0, 0.2]} />
        <Flat color="#7d8a96" outline />
      </mesh>
      {/* grip ridges along the top */}
      {[-0.27, -0.09, 0.09, 0.27].map((x) => (
        <mesh key={x} position={[x, 0.42, 0.11]}>
          <boxGeometry args={[0.1, 0.12, 0.03]} />
          <Flat color="#66727d" />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} ref={side === 1 ? glow : undefined} position={[0, -0.06, side * 0.11]}>
          <boxGeometry args={[0.62, 0.5, 0.02]} />
          <Flat color={accent} emissive={accent} emissiveIntensity={0.15} />
        </mesh>
      ))}
      {/* a d-pad on the label */}
      {[0, Math.PI / 2].map((angle) => (
        <mesh key={angle} position={[0, -0.06, 0.125]} rotation={[0, 0, angle]}>
          <boxGeometry args={[0.26, 0.08, 0.02]} />
          <Flat color={ink} />
        </mesh>
      ))}
      <mesh position={[0, -0.48, 0]}>
        <boxGeometry args={[0.6, 0.08, 0.12]} />
        <Flat color={palette.gold} />
      </mesh>
    </group>
  )
}

/** Real-Time Transcription: a studio microphone with sound waves rippling out. */
function Microphone({ accent, glow }: DioramaProps) {
  return (
    <group position={[0, -0.2, 0]}>
      <mesh position={[0, -0.55, 0]}>
        <cylinderGeometry args={[0.32, 0.36, 0.08, 8]} />
        <Flat color={ink} outline />
      </mesh>
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.6, 5]} />
        <Flat color="#7d8a96" />
      </mesh>
      <mesh castShadow position={[0, 0.25, 0]} scale={[1, 1.25, 1]}>
        <icosahedronGeometry args={[0.3, 1]} />
        <Flat color="#5c6b76" outline />
      </mesh>
      <mesh ref={glow} position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.31, 0.04, 4, 12]} />
        <Flat color={accent} emissive={accent} emissiveIntensity={0.15} />
      </mesh>
      {[1, 2].map((ring) =>
        [-1, 1].map((side) => (
          <mesh key={`${ring}${side}`} position={[0, 0.25, 0]} rotation={[0, side === 1 ? 0 : Math.PI, 0]}>
            <torusGeometry args={[0.35 + ring * 0.2, 0.03, 3, 10, Math.PI * 0.5]} />
            <Flat color={accent} />
          </mesh>
        )),
      )}
    </group>
  )
}

/** CoursePilot AI: a stack of course books under a graduation cap, a paper plane taking off. */
function CourseStack({ accent, glow }: DioramaProps) {
  return (
    <group position={[0, -0.45, 0]}>
      {[[palette.sky, 0.04], [palette.pink, -0.1], [palette.cream, 0.12]].map(([color, turn], i) => (
        <mesh key={i} castShadow position={[0, i * 0.2, 0]} rotation={[0, turn as number, 0]}>
          <boxGeometry args={[0.85, 0.18, 0.62]} />
          <Flat color={color as string} outline />
        </mesh>
      ))}
      <group position={[0, 0.72, 0]} rotation={[0.12, 0.4, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.22, 0.25, 0.18, 8]} />
          <Flat color={ink} />
        </mesh>
        <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 4, 0]}>
          <boxGeometry args={[0.72, 0.04, 0.72]} />
          <Flat color={ink} outline />
        </mesh>
        <mesh ref={glow} position={[0, 0.15, 0]}>
          <icosahedronGeometry args={[0.06, 0]} />
          <Flat color={accent} emissive={accent} emissiveIntensity={0.15} />
        </mesh>
        <mesh position={[0.3, -0.05, 0.12]} rotation={[0, 0, 0.2]}>
          <boxGeometry args={[0.03, 0.32, 0.03]} />
          <Flat color={accent} />
        </mesh>
      </group>
      {/* paper plane */}
      <mesh position={[0.62, 1.2, 0.1]} rotation={[0.2, 0.6, -0.4]} scale={[0.5, 0.12, 1]}>
        <coneGeometry args={[0.25, 0.5, 3]} />
        <Flat color={palette.cream} outline />
      </mesh>
    </group>
  )
}

const dioramas: Record<string, (props: DioramaProps) => ReactNode> = {
  microinternship: JobBoard,
  "schrodingers-human": ChatBox,
  gamevault: Cartridge,
  rtsr: Microphone,
  "coursepilot-ai": CourseStack,
}

/** The project's diorama, or null if it doesn't have one (the caller falls back to a shape). */
export function Diorama({ id, ...props }: DioramaProps & { id: string }) {
  const Scene = dioramas[id]
  return Scene ? <Scene {...props} /> : null
}

export const hasDiorama = (id: string) => id in dioramas
