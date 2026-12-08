"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Euler, MathUtils, Quaternion, Vector3, type Group } from "three"

import { birdPosition } from "@/components/world/scene/Flight"
import { Flat } from "@/components/world/scene/lowpoly"

const where = new Vector3()
const facing = new Quaternion()
const euler = new Euler()
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

/**
 * What the penguin is up to, written each frame by whoever's directing it (the Post
 * Office postmaster). Leave it out and the penguin just stands, sways and waves.
 */
export type PenguinPose = {
  /** 0..1 waddle: rocking side to side and stepping. */
  walk: number
  /** Extra wave (0..1): a big flipper wave, e.g. at a bird that just landed. */
  wave: number
  /** 0..1 preening: leans in and rubs its chest with a flipper. */
  preen: number
  /** Head-and-shoulders glance (radians), for looking around. */
  look: number
  /** 0..1 a slip: feet go, it windmills, then catches itself. */
  slip: number
  /** Raise the free flipper (posting a letter, pinning a card). */
  reach: number
  /** Holding a letter in its flipper. */
  carry: boolean
  /** Turn to follow the bird (only while standing about). */
  watch: boolean
}

export const restingPose = (): PenguinPose => ({ walk: 0, wave: 0, preen: 0, look: 0, slip: 0, reach: 0, carry: false, watch: true })

/**
 * The Post Office penguin: deep-green coat, lime scarf, faces +Z.
 * With `watch`, it turns to follow the bird and waves harder the closer it gets.
 */
export function Penguin({ watch = false, pose, ...props }: React.JSX.IntrinsicElements["group"] & { watch?: boolean; pose?: React.RefObject<PenguinPose> }) {
  const outer = useRef<Group>(null)
  const turn = useRef<Group>(null)
  const root = useRef<Group>(null)
  const wave = useRef<Group>(null)
  const other = useRef<Group>(null)
  const letter = useRef<Group>(null)
  const feet = useRef<(Group | null)[]>([])
  const phase = useRef(0)

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const p = pose?.current
    const walk = p?.walk ?? 0
    const following = (p ? p.watch : true) && watch
    let near = 1
    if (outer.current && turn.current) {
      let desired = p?.look ?? 0
      if (following) {
        outer.current.getWorldPosition(where)
        euler.setFromQuaternion(outer.current.getWorldQuaternion(facing), "YXZ")
        const dx = birdPosition.x - where.x
        const dz = birdPosition.z - where.z
        const distance = Math.hypot(dx, dz)
        near = Math.max(0, 1 - distance / 16)
        if (near > 0) desired = MathUtils.clamp(wrap(Math.atan2(dx, dz) - euler.y), -1.4, 1.4)
      }
      turn.current.rotation.y += wrap(desired - turn.current.rotation.y) * Math.min(1, delta * 3)
    }

    phase.current += delta * 9 * walk
    const step = Math.sin(phase.current)
    const slip = p?.slip ?? 0
    const preen = p?.preen ?? 0
    if (root.current) {
      // a waddle rocks side to side; a slip throws it back, then it rights itself
      const slipBack = Math.sin(Math.PI * Math.min(1, slip * 1.6)) * (slip < 1 ? 1 : 0)
      root.current.rotation.z = Math.sin(t * 1.6) * 0.05 * (1 - walk) + step * 0.2 * walk + Math.sin(t * 14) * 0.06 * preen
      root.current.rotation.x = -slipBack * 0.75 + preen * 0.3
      root.current.position.y = Math.abs(step) * 0.07 * walk + slipBack * 0.12
    }
    feet.current.forEach((foot, i) => {
      if (foot) foot.position.z = (i ? step : -step) * 0.12 * walk + (slip > 0 && slip < 0.6 ? 0.25 * Math.sin(slip * 30 + i) : 0)
    })
    const flail = slip > 0 && slip < 0.8 ? Math.sin(t * 22) * 0.6 : 0
    if (wave.current) {
      const waving = Math.max(p?.wave ?? 0, 0)
      const idleWave = Math.max(0, Math.sin(t * (2.2 + near * 3))) * (0.3 + near * 0.8) * (1 - walk)
      const bigWave = waving * (0.9 + Math.sin(t * 9) * 0.5)
      wave.current.rotation.z = 0.5 + Math.max(idleWave, bigWave) + (p?.reach ?? 0) * 1.8 + flail + walk * step * 0.2
    }
    if (other.current) {
      // preening: the other flipper rubs the chest; carrying: held out with the letter
      other.current.rotation.z = -0.35 - flail - walk * step * 0.2 + (p?.carry ? -0.5 : 0) + preen * 0.9
      other.current.rotation.x = preen * -0.6
    }
    if (letter.current) letter.current.visible = Boolean(p?.carry)
  })

  return (
    <group ref={outer} {...props}>
      <group ref={turn}>
      <group ref={root}>
        {/* body */}
        <mesh castShadow position={[0, 1.15, 0]} scale={[0.9, 1.15, 0.85]}>
          <icosahedronGeometry args={[1, 1]} />
          <Flat color="#153b2b" outline />
        </mesh>
        {/* belly */}
        <mesh position={[0, 1.0, 0.36]} scale={[0.72, 0.95, 0.6]}>
          <icosahedronGeometry args={[0.95, 1]} />
          <Flat color="#f7f3e8" />
        </mesh>
        {/* eyes */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.28, 1.68, 0.72]} scale={[1, 1.3, 0.6]}>
            <icosahedronGeometry args={[0.08, 0]} />
            <Flat color="#0b2f23" />
          </mesh>
        ))}
        {/* cheeks */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.46, 1.5, 0.62]} scale={[1, 0.6, 0.5]}>
            <icosahedronGeometry args={[0.1, 0]} />
            <Flat color="#f0a6c8" />
          </mesh>
        ))}
        {/* beak */}
        <mesh position={[0, 1.52, 0.86]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.14, 0.32, 4]} />
          <Flat color="#e1aa66" />
        </mesh>
        {/* scarf */}
        <mesh castShadow position={[0, 1.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.74, 0.13, 5, 10]} />
          <Flat color="#d5e8b4" />
        </mesh>
        <mesh castShadow position={[0.42, 1.0, 0.5]} rotation={[0.2, 0, 0.25]}>
          <boxGeometry args={[0.24, 0.5, 0.1]} />
          <Flat color="#d5e8b4" />
        </mesh>
        {/* flippers */}
        <group ref={other} position={[-0.78, 1.25, 0]} rotation={[0, 0, -0.35]}>
          <mesh castShadow position={[0, -0.4, 0]} scale={[0.22, 0.6, 0.4]}>
            <icosahedronGeometry args={[0.8, 0]} />
            <Flat color="#153b2b" />
          </mesh>
          {/* a letter, when it's carrying one */}
          <group ref={letter} visible={false} position={[-0.05, -0.85, 0.25]} rotation={[0.3, 0, 0.2]}>
            <mesh castShadow>
              <boxGeometry args={[0.5, 0.34, 0.04]} />
              <Flat color="#fbf5e2" />
            </mesh>
            <mesh position={[0.15, 0.08, 0.025]}>
              <boxGeometry args={[0.1, 0.1, 0.01]} />
              <Flat color="#f0a6c8" />
            </mesh>
          </group>
        </group>
        <group ref={wave} position={[0.78, 1.25, 0]}>
          <mesh castShadow position={[0, -0.4, 0]} scale={[0.22, 0.6, 0.4]}>
            <icosahedronGeometry args={[0.8, 0]} />
            <Flat color="#153b2b" />
          </mesh>
        </group>
        {/* feet */}
        {[-1, 1].map((side, i) => (
          <group key={side} ref={(foot) => { feet.current[i] = foot }}>
            <mesh castShadow position={[side * 0.3, 0.08, 0.3]} scale={[1, 0.35, 1.4]}>
              <icosahedronGeometry args={[0.22, 0]} />
              <Flat color="#e1aa66" />
            </mesh>
          </group>
        ))}
      </group>
      </group>
    </group>
  )
}
