"use client"

import { Suspense, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import { Billboard, Text, useCursor } from "@react-three/drei"
import { Object3D, Quaternion, Vector3, type Group, type InstancedMesh, type Mesh, type MeshStandardMaterial } from "three"

import { sound } from "@/components/world/audio"
import { emit } from "@/components/world/fx"
import {
  bump,
  gate,
  GATE_NORMAL,
  ghost,
  GHOST_STEP,
  OBSTACLE_RADIUS,
  obstacleLegs,
  race,
  RING_RADIUS,
  ringDirections,
  rings,
  useRace,
} from "@/components/world/race"
import { palette } from "@/components/world/islands"
import { world } from "@/components/world/store"
import { birdPosition } from "@/components/world/scene/Flight"
import { Flat, outlineColor } from "@/components/world/scene/lowpoly"

const FONT = "/fonts/fraunces-600.woff"
const Z = new Vector3(0, 0, 1)
const UP = new Vector3(0, 1, 0)
const OFF_TRACK = 24
const BIRD_RADIUS = 0.7

const facing = (direction: Vector3) => new Quaternion().setFromUnitVectors(Z, direction)

/** Where a leg's rock sits at time t: drifting side to side across the lane. */
function rockPosition(leg: number, t: number, out: Vector3) {
  const from = leg === 0 ? gate : rings[leg - 1]
  const to = rings[leg]
  const direction = to.clone().sub(from).normalize()
  const side = direction.clone().cross(UP).normalize()
  return out.lerpVectors(from, to, 0.5).addScaledVector(side, Math.sin(t * 0.7 + leg * 1.7) * (RING_RADIUS + 1.5))
}

function distanceToSegment(p: Vector3, a: Vector3, b: Vector3) {
  const ab = b.clone().sub(a)
  const k = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq()))
  return p.distanceTo(a.clone().addScaledVector(ab, k))
}

/** The start gate is always there; click it (or the HUD button) to race. */
function StartGate({ racing }: { racing: boolean }) {
  const [hovered, setHovered] = useState(false)
  useCursor(hovered && !racing)
  // last leg: the gate is the finish, so it glows gold like the ring you're chasing
  const finishNext = useRace((state) => state?.status === "running" && state.next === rings.length - 1)
  const torus = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!torus.current || !finishNext) return
    const pulse = Math.sin(clock.elapsedTime * 5)
    torus.current.scale.setScalar(1 + pulse * 0.04)
    ;(torus.current.material as MeshStandardMaterial).emissiveIntensity = 1.9 + pulse * 0.6
  })
  const quaternion = useMemo(() => facing(GATE_NORMAL), [])
  return (
    <group position={gate.toArray()}>
      <group
        quaternion={quaternion}
        onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); if (!racing) world.pickRace() }}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => { event.stopPropagation(); setHovered(true) }}
        onPointerOut={() => setHovered(false)}
      >
        <mesh ref={torus} castShadow>
          <torusGeometry args={[RING_RADIUS + 0.9, 0.55, 8, 28]} />
          <Flat
            color={finishNext ? palette.gold : palette.pink}
            emissive={finishNext ? palette.gold : palette.pink}
            emissiveIntensity={finishNext ? 1.9 : hovered ? 0.5 : 0.15}
            outline
          />
        </mesh>
        {/* checkered blocks round the gate */}
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * (RING_RADIUS + 0.9), Math.sin(a) * (RING_RADIUS + 0.9), 0]} rotation={[0, 0, a]}>
              <boxGeometry args={[0.5, 0.5, 1.3]} />
              <Flat color={i % 2 ? palette.cream : palette.forest} />
            </mesh>
          )
        })}
      </group>
      {finishNext && (
        <Suspense fallback={null}>
          <Billboard position={[0, RING_RADIUS + 2.6, 0]}>
            <Text font={FONT} fontSize={1.8} color={palette.gold} outlineWidth={0.1} outlineColor={outlineColor} anchorX="center">
              Finish
            </Text>
          </Billboard>
        </Suspense>
      )}
      {!racing && (
        <Suspense fallback={null}>
          <Billboard position={[0, RING_RADIUS + 2.6, 0]}>
            <Text font={FONT} fontSize={1.8} color={palette.cream} outlineWidth={0.1} outlineColor={outlineColor} anchorX="center">
              Sky Race
            </Text>
            <Text font={FONT} fontSize={0.7} position={[0, -1.4, 0]} color={palette.lime} outlineWidth={0.06} outlineColor={outlineColor} anchorX="center">
              click the gate to start
            </Text>
          </Billboard>
        </Suspense>
      )}
    </group>
  )
}

function Ring({ index }: { index: number }) {
  const mesh = useRef<Mesh>(null)
  const next = useRace((state) => state?.next ?? 0)
  const quaternion = useMemo(() => facing(ringDirections[index]), [index])
  const passed = index < next
  const current = index === next
  useFrame(({ clock }) => {
    if (!mesh.current || !current) return
    const pulse = 1 + Math.sin(clock.elapsedTime * 5) * 0.05
    mesh.current.scale.setScalar(pulse)
    ;(mesh.current.material as MeshStandardMaterial).emissiveIntensity = 1.9 + Math.sin(clock.elapsedTime * 5) * 0.6
  })
  if (index === rings.length - 1) return null // the finish is the start gate
  return (
    <mesh ref={mesh} position={rings[index].toArray()} quaternion={quaternion} scale={passed ? 0.6 : 1} visible={!passed}>
      <torusGeometry args={[RING_RADIUS, 0.32, 8, 28]} />
      <Flat color={current ? palette.gold : palette.cream} emissive={current ? palette.gold : palette.cream} emissiveIntensity={current ? 1.9 : 0.1} outline />
    </mesh>
  )
}

/** Glowing beads along the racing line, so it's easy to stay in your lane. */
function LaneMarkers() {
  const mesh = useRef<InstancedMesh>(null)
  const beads = useMemo(() => {
    const list: Vector3[] = []
    let from = gate
    for (const to of rings) {
      const length = from.distanceTo(to)
      const count = Math.floor(length / 7)
      for (let i = 1; i < count; i++) list.push(from.clone().lerp(to, i / count))
      from = to
    }
    return list
  }, [])
  useLayoutEffect(() => {
    const dummy = new Object3D()
    beads.forEach((bead, i) => {
      dummy.position.copy(bead)
      dummy.scale.setScalar(0.22)
      dummy.updateMatrix()
      mesh.current?.setMatrixAt(i, dummy.matrix)
    })
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true
  }, [beads])
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, beads.length]}>
      <octahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={palette.lime} emissive={palette.lime} emissiveIntensity={1.6} flatShading />
    </instancedMesh>
  )
}

function Rock({ leg }: { leg: number }) {
  const mesh = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!mesh.current) return
    rockPosition(leg, clock.elapsedTime, mesh.current.position)
    mesh.current.rotation.set(clock.elapsedTime * 0.3 + leg, clock.elapsedTime * 0.2, 0)
  })
  return (
    <mesh ref={mesh} castShadow scale={OBSTACLE_RADIUS}>
      <dodecahedronGeometry args={[1, 0]} />
      <Flat color="#8a7764" outline />
    </mesh>
  )
}

/** Points from above the bird to the next ring. */
function Pointer() {
  const group = useRef<Group>(null)
  const target = useRace((state) => (state && state.status !== "finished" ? rings[Math.min(state.next, rings.length - 1)] : null))
  useFrame(() => {
    if (!group.current || !target) return
    group.current.position.set(birdPosition.x, birdPosition.y + 1.9, birdPosition.z)
    group.current.lookAt(target)
  })
  if (!target) return null
  return (
    <group ref={group}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.3]}>
        <coneGeometry args={[0.28, 0.8, 4]} />
        <meshStandardMaterial color={palette.gold} emissive={palette.gold} emissiveIntensity={2} flatShading />
      </mesh>
    </group>
  )
}

/** Countdown, ring passes, rock hits and the off-track check. */
function Referee() {
  const beeped = useRef(-1)
  const lastHit = useRef(0)
  const scratch = useMemo(() => ({ rock: new Vector3(), relative: new Vector3() }), [])
  useFrame(({ clock }) => {
    const state = race.getState()
    if (!state) { beeped.current = -1; return }
    const now = performance.now()
    if (state.status === "countdown") {
      const second = Math.floor((now - state.countdownAt) / 1000)
      if (second !== beeped.current && second < 3) { beeped.current = second; sound.beep(false) }
      if (race.tick(now)) sound.beep(true)
      return
    }
    if (state.status !== "running") return

    // record this run, for next time's ghost
    if ((now - state.startedAt) / GHOST_STEP >= ghost.recording.length / 3) race.record(birdPosition.x, birdPosition.y, birdPosition.z)

    // through the next ring?
    const index = state.next
    const relative = scratch.relative.copy(birdPosition).sub(rings[index])
    const along = relative.dot(ringDirections[index])
    const radial = relative.addScaledVector(ringDirections[index], -along).length()
    if (radial < RING_RADIUS + 0.2 && Math.abs(along) < 2.2) {
      race.pass(now)
      sound.ding(index)
      emit("spark", rings[index].x, rings[index].y, rings[index].z, 18, 2.5)
      if (race.getState()?.status === "finished") {
        sound.fanfare()
        // confetti from the gate and all round the bird
        emit("confetti", rings[index].x, rings[index].y, rings[index].z, 36, 3)
        emit("confetti", birdPosition.x, birdPosition.y + 1, birdPosition.z, 24, 2)
      }
      return
    }

    // rocks: a knock, a puff of feathers, and a time penalty
    for (const leg of obstacleLegs) {
      const rock = rockPosition(leg, clock.elapsedTime, scratch.rock)
      if (rock.distanceTo(birdPosition) < OBSTACLE_RADIUS + BIRD_RADIUS && now - lastHit.current > 900) {
        lastHit.current = now
        bump.direction.copy(birdPosition).sub(rock).normalize()
        bump.pending = true
        race.hit()
        sound.bump()
        emit("feather", birdPosition.x, birdPosition.y, birdPosition.z, 6, 1.2)
      }
    }

    const from = index === 0 ? gate : rings[index - 1]
    race.setOffTrack(distanceToSegment(birdPosition, from, rings[index]) > OFF_TRACK)
  })
  return null
}

/** Your best run, flown again beside you as a pale glider. */
function Ghost() {
  const group = useRef<Group>(null)
  const scratch = useMemo(() => ({ ahead: new Vector3() }), [])
  useFrame(() => {
    const g = group.current
    const state = race.getState()
    const path = ghost.best
    if (!g) return
    if (!path || path.length < 6 || state?.status !== "running") { g.visible = false; return }
    const samples = path.length / 3
    const f = (performance.now() - state.startedAt) / GHOST_STEP
    if (f >= samples - 1) { g.visible = false; return }
    const i = Math.floor(f)
    const k = f - i
    const at = (n: number, axis: number) => path[Math.min(samples - 1, n) * 3 + axis]
    g.visible = true
    g.position.set(
      at(i, 0) + (at(i + 1, 0) - at(i, 0)) * k,
      at(i, 1) + (at(i + 1, 1) - at(i, 1)) * k,
      at(i, 2) + (at(i + 1, 2) - at(i, 2)) * k,
    )
    scratch.ahead.set(at(i + 2, 0), at(i + 2, 1), at(i + 2, 2))
    if (scratch.ahead.distanceToSquared(g.position) > 0.01) g.lookAt(scratch.ahead)
  })
  return (
    <group ref={group} visible={false}>
      {/* modelled facing +z, as lookAt expects */}
      <mesh scale={[0.35, 0.3, 0.7]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#ffffff" emissive="#dff4ff" emissiveIntensity={0.6} transparent opacity={0.4} depthWrite={false} flatShading />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.75, 0.05, -0.05]} rotation={[0, 0, side * 0.15]}>
          <boxGeometry args={[1.2, 0.05, 0.4]} />
          <meshStandardMaterial color="#ffffff" emissive="#dff4ff" emissiveIntensity={0.6} transparent opacity={0.35} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

export function Race() {
  const racing = useRace((state) => state !== null && state.status !== "finished")
  // each course (and direction) gets fresh rings, rocks and lane markers
  const course = useRace((state) => (state ? `${state.course}${state.reverse ? "-r" : ""}` : ""))
  return (
    <>
      <StartGate racing={racing} />
      <Referee />
      {racing && (
        <group key={course}>
          {rings.map((_, i) => <Ring key={i} index={i} />)}
          {obstacleLegs.map((leg) => <Rock key={leg} leg={leg} />)}
          <LaneMarkers />
          <Pointer />
          <Ghost />
        </group>
      )}
    </>
  )
}
