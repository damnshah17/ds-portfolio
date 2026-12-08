"use client"

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import { Billboard, Html, Outlines, Text, useCursor } from "@react-three/drei"
import {
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Object3D,
  Quaternion,
  RepeatWrapping,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshStandardMaterial,
} from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import {
  accentColor,
  featuredProjects,
  islandById,
  islandDepth,
  islands,
  palette,
  stumpLocal,
  type Island,
} from "@/components/world/islands"
import { world } from "@/components/world/store"
import { journeyChronological, journeyStone, layout, MONUMENT_DISTANCE, monumentAngle, PENGUIN_SCALE } from "@/components/world/props"
import { guestbookComments, guestbookPrompts } from "@/components/data/comments"
import { birdPosition } from "@/components/world/scene/Flight"
import { flightInfo, nudge } from "@/components/world/fx"
import { sound } from "@/components/world/audio"
import { Flat, instanceColored, jitter, outlineColor, paint, seeded, vertexColored } from "@/components/world/scene/lowpoly"
import { Diorama, hasDiorama } from "@/components/world/scene/Dioramas"
import { Forest, Scatter, Underneath, Wildlife, Wind } from "@/components/world/scene/Nature"
import { Penguin, restingPose, type PenguinPose } from "@/components/world/scene/Penguin"
import { Rainbow } from "@/components/world/scene/Events"
import { mailFlag, postmaster, usePinnedNotes, type Note } from "@/components/world/postmaster"
import { useSunset } from "@/components/world/sunset"

const wood = "#9a6b43"
const rock = "#8a7764"
const cliffColor = "#a3896b"
const rimColor = "#5d7a3e"
const FONT = "/fonts/fraunces-600.woff"

const scratch = new Vector3()

/** 0..1: how close the bird is to this object (1 = right on it). */
function closeness(object: Object3D, range: number) {
  object.getWorldPosition(scratch)
  const d = Math.hypot(birdPosition.x - scratch.x, (birdPosition.y - scratch.y) * 0.6, birdPosition.z - scratch.z)
  return Math.max(0, 1 - d / range)
}

const glow = (mesh: Mesh | null, intensity: number) => {
  if (mesh) (mesh.material as MeshStandardMaterial).emissiveIntensity = intensity
}

/** Clickable landmark: pointer cursor, gentle hover lift, opens a panel. */
function Hotspot({ children, onSelect, label, labelY = 3 }: { children: ReactNode; onSelect: () => void; label?: string; labelY?: number }) {
  const [hovered, setHovered] = useState(false)
  const group = useRef<Group>(null)
  useCursor(hovered)
  useFrame((_, delta) => {
    if (!group.current) return
    const target = hovered ? 1.06 : 1
    const s = group.current.scale.x + (target - group.current.scale.x) * Math.min(1, delta * 10)
    group.current.scale.setScalar(s)
  })
  return (
    <group
      ref={group}
      onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); onSelect() }}
      onPointerOver={(event: ThreeEvent<PointerEvent>) => { event.stopPropagation(); setHovered(true) }}
      onPointerOut={() => setHovered(false)}
    >
      {children}
      {label && hovered && (
        <Html position={[0, labelY, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <span className="world-tooltip">{label}</span>
        </Html>
      )}
    </group>
  )
}

/** Streaky foam, scrolled down the falling sheet so the water looks like it's moving. */
function foamTexture(seed: number) {
  const canvas = document.createElement("canvas")
  canvas.width = 64
  canvas.height = 256
  const context = canvas.getContext("2d")
  if (context) {
    const random = seeded(seed)
    context.fillStyle = "#9ad7f5"
    context.fillRect(0, 0, 64, 256)
    for (let i = 0; i < 70; i++) {
      context.fillStyle = `rgba(255,255,255,${0.25 + random() * 0.5})`
      context.fillRect(random() * 64, random() * 256, 1 + random() * 3, 14 + random() * 50)
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(1, 3)
  return texture
}

/** A stream across the grass that spills off the edge, foaming down into a cloud of mist. */
function Waterfall({ island, angle, calm }: { island: Island; angle: number; calm: boolean }) {
  const drops = useRef<InstancedMesh>(null)
  const mist = useRef<InstancedMesh>(null)
  const r = island.radius
  const seeds = useMemo(() => {
    const random = seeded(Math.round(r * 97))
    return Array.from({ length: 22 }, () => ({ phase: random(), x: (random() - 0.5) * 1.4, speed: 0.6 + random() * 0.6 }))
  }, [r])
  const foam = useMemo(() => foamTexture(Math.round(r * 41)), [r])
  useEffect(() => () => foam.dispose(), [foam])
  const sheet = useRef<MeshStandardMaterial>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const scrolling = sheet.current?.map
    if (scrolling && !calm) scrolling.offset.y += Math.min(delta, 0.05) * 0.9
    const mesh = drops.current
    if (mesh) {
      seeds.forEach((seed, i) => {
        const k = (t * 0.35 * seed.speed + seed.phase) % 1
        dummy.position.set(seed.x, -0.8 - k * 18, 0.35)
        dummy.scale.setScalar(1 - k * 0.6)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
    const puffs = mist.current
    if (puffs) {
      for (let i = 0; i < 5; i++) {
        const k = (t * 0.25 + i / 5) % 1
        dummy.position.set((i - 2) * 0.6, -18 + k * 1.6, 0.3 + Math.sin(i * 2.1) * 0.6)
        dummy.scale.setScalar(0.8 + k * 1.6)
        dummy.updateMatrix()
        puffs.setMatrixAt(i, dummy.matrix)
      }
      puffs.instanceMatrix.needsUpdate = true
    }
  })
  return (
    <group rotation={[0, angle, 0]}>
      {/* stream on the grass */}
      <mesh position={[0, 0.04, r * 0.7]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.5, r * 0.62]} />
        <meshStandardMaterial color="#8fd3f1" emissive="#5fb3e3" emissiveIntensity={0.25} roughness={0.2} />
      </mesh>
      {/* falling sheet, foaming as it drops */}
      <group position={[0, 0, r * 1.005]}>
        <mesh position={[0, -9, 0.15]}>
          <boxGeometry args={[1.5, 18, 0.25]} />
          <meshStandardMaterial ref={sheet} map={foam} color="#ffffff" emissive="#6fc0ea" emissiveIntensity={0.25} transparent opacity={0.8} roughness={0.15} />
        </mesh>
        <instancedMesh ref={drops} args={[undefined, undefined, seeds.length]}>
          <icosahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial color="#ffffff" emissive="#d9f2ff" emissiveIntensity={0.5} />
        </instancedMesh>
        {island.id === "hub" && <Rainbow />}
        <instancedMesh ref={mist} args={[undefined, undefined, 5]} frustumCulled={false}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#ffffff" emissive="#eef8ff" emissiveIntensity={0.4} transparent opacity={0.45} depthWrite={false} flatShading />
        </instancedMesh>
      </group>
    </group>
  )
}

/** Floating 3D name sign that always faces the camera. */
function IslandSign({ island }: { island: Island }) {
  const sign = useRef<Group>(null)
  useFrame(({ camera }) => {
    if (!sign.current) return
    // a landmark from afar; up close (or while exploring) it would just cover the view
    sign.current.getWorldPosition(scratch)
    sign.current.visible = !world.getState().explore && camera.position.distanceTo(scratch) > 30
  })
  return (
    <Billboard ref={sign} position={[0, 6.6 * island.decorScale, 0]}>
      <Text font={FONT} fontSize={3} color={palette.cream} outlineWidth={0.14} outlineColor={outlineColor} anchorX="center" anchorY="middle" letterSpacing={-0.02}>
        {island.name}
      </Text>
      <mesh position={[0, -1.75, 0]}>
        <boxGeometry args={[Math.max(3, island.name.length * 0.9), 0.18, 0.05]} />
        <meshBasicMaterial color={island.accent} />
      </mesh>
    </Billboard>
  )
}

const waterfalls: Partial<Record<Island["id"], number>> = { hub: -2.2, journey: 0.6, sidequests: 2.6 }

function IslandBase({ island, labels, calm, children }: { island: Island; labels: boolean; calm: boolean; children: ReactNode }) {
  const [x, y, z] = island.position
  const r = island.radius
  const depth = islandDepth(island)
  // layered silhouette: grass cap, then dirt lip, cliff band and rocky underside merged into one mesh
  const underside = useMemo(() => {
    const coneHeight = 1 + depth - 3
    const rim = paint(new CylinderGeometry(r * 1.012, r * 0.985, 0.35, 32), rimColor).translate(0, -0.85, 0)
    const cliff = paint(jitter(new CylinderGeometry(r * 0.985, r * 0.94, 2.2, 16, 2, true), r * 0.04, r + 3), cliffColor).translate(0, -2, 0)
    const cone = new ConeGeometry(r * 0.94, coneHeight, 14, 5)
    cone.rotateX(Math.PI)
    const rockPart = paint(jitter(cone, r * 0.15, r), rock).translate(0, -3 - coneHeight / 2, 0)
    const merged = mergeGeometries([rim, cliff, rockPart])
    for (const part of [rim, cliff, rockPart]) part.dispose()
    // darker and a little cooler towards the tip, as if lit only by the sky
    const position = merged.attributes.position
    const color = merged.attributes.color
    const bottom = 3 + coneHeight
    for (let i = 0; i < position.count; i++) {
      const k = Math.min(1, Math.max(0, (-position.getY(i) - 0.7) / bottom))
      const shade = 1 - k * 0.5
      color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade + k * 0.035)
    }
    return merged
  }, [r, depth])
  useEffect(() => () => underside.dispose(), [underside])
  const fall = waterfalls[island.id]

  return (
    <group position={[x, y, z]}>
      <mesh
        receiveShadow
        position={[0, -0.35, 0]}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation()
          // already standing here: a click on the grass shouldn't start a landing routine
          if (flightInfo.grounded && world.getState().nearby === island.id) return
          world.setAutopilot(island.id)
        }}
      >
        <cylinderGeometry args={[r, r * 0.995, 0.7, 32]} />
        <Flat color={island.grass} />
        <Outlines thickness={0.14} color={outlineColor} />
      </mesh>
      <mesh castShadow receiveShadow geometry={underside} material={vertexColored}>
        <Outlines thickness={0.16} color={outlineColor} />
      </mesh>
      {fall !== undefined && <Waterfall island={island} angle={fall} calm={calm} />}
      {labels && (
        <Suspense fallback={null}>
          <IslandSign island={island} />
        </Suspense>
      )}
      <group scale={island.decorScale}>{children}</group>
    </group>
  )
}

/* ---------- Hub ---------- */

function Signpost() {
  const others = islands.filter((island) => island.id !== "hub")
  const gem = useRef<Mesh>(null)
  useFrame(({ clock }, delta) => {
    if (!gem.current) return
    const near = closeness(gem.current, 9)
    gem.current.rotation.y += delta * (0.6 + near * 4)
    gem.current.position.y = 3.55 + Math.sin(clock.elapsedTime * 2) * 0.05 * near
    glow(gem.current, 0.4 + near * 2.2)
  })
  return (
    <group position={[layout.hub.signpost[0], 0, layout.hub.signpost[1]]}>
      <Hotspot onSelect={() => world.explore("hub", 0)} label="About me" labelY={4.6}>
        <mesh castShadow position={[0, 1.7, 0]}>
          <cylinderGeometry args={[0.16, 0.2, 3.4, 6]} />
          <Flat color={wood} outline />
        </mesh>
        {others.map((island, i) => {
          const angle = Math.atan2(island.position[0], island.position[2])
          return (
            <group key={island.id} position={[0, 1.6 + i * 0.48, 0]} rotation={[0, angle - Math.PI / 2, 0]}>
              <mesh castShadow position={[0.85, 0, 0]}>
                <boxGeometry args={[1.5, 0.36, 0.12]} />
                <Flat color={island.accent} outline />
              </mesh>
              <mesh castShadow position={[1.72, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
                <coneGeometry args={[0.26, 0.3, 3]} />
                <Flat color={island.accent} outline />
              </mesh>
              {/* the island's name, readable from either side */}
              <Suspense fallback={null}>
                {[1, -1].map((side) => (
                  <Text
                    key={side}
                    font={FONT}
                    fontSize={0.2}
                    maxWidth={1.4}
                    position={[0.85, -0.01, side * 0.065]}
                    rotation={[0, side === 1 ? 0 : Math.PI, 0]}
                    color={palette.cream}
                    outlineWidth={0.012}
                    outlineColor={outlineColor}
                    anchorX="center"
                    anchorY="middle"
                  >
                    {island.name}
                  </Text>
                ))}
              </Suspense>
            </group>
          )
        })}
        <mesh ref={gem} castShadow position={[0, 3.55, 0]}>
          <octahedronGeometry args={[0.28, 0]} />
          <Flat color={palette.gold} emissive={palette.gold} emissiveIntensity={0.25} outline />
        </mesh>
      </Hotspot>
    </group>
  )
}

function HubDecor() {
  const { bench } = layout.hub
  return (
    <>
      <Signpost />
      {/* the bird's favourite stump */}
      <mesh castShadow receiveShadow position={[stumpLocal[0], stumpLocal[1] / 2, stumpLocal[2]]}>
        <cylinderGeometry args={[0.55, 0.7, stumpLocal[1], 7]} />
        <Flat color={wood} outline />
      </mesh>
      <mesh position={[stumpLocal[0], stumpLocal[1] + 0.01, stumpLocal[2]]}>
        <cylinderGeometry args={[0.5, 0.5, 0.02, 7]} />
        <Flat color="#d9b98c" />
      </mesh>
      {/* a little bench for sitting and thinking */}
      <group position={[bench.at[0], 0, bench.at[1]]} rotation={[0, bench.angle, 0]}>
        <Hotspot onSelect={() => world.explore("hub", 1)} label="What I'm up to" labelY={1.6}>
          <mesh castShadow receiveShadow position={[0, 0.55, 0]}>
            <boxGeometry args={[1.8, 0.14, 0.6]} />
            <Flat color={palette.gold} outline />
          </mesh>
          {[-0.7, 0.7].map((x) => (
            <mesh key={x} castShadow position={[x, 0.25, 0]}>
              <boxGeometry args={[0.14, 0.5, 0.5]} />
              <Flat color={wood} outline />
            </mesh>
          ))}
          {/* a coffee cup someone left behind */}
          <mesh castShadow position={[0.55, 0.72, 0.05]}>
            <cylinderGeometry args={[0.09, 0.07, 0.2, 7]} />
            <Flat color={palette.cream} outline />
          </mesh>
        </Hotspot>
      </group>
    </>
  )
}

/* ---------- Work ---------- */

const monumentShapes = [
  <octahedronGeometry key="o" args={[0.9, 0]} />,
  <boxGeometry key="b" args={[1.1, 1.5, 1.1]} />,
  <dodecahedronGeometry key="d" args={[0.85, 0]} />,
  <coneGeometry key="c" args={[0.9, 1.7, 5]} />,
  <icosahedronGeometry key="i" args={[0.9, 0]} />,
]
const stone = "#b9ae99"

/** A stone pedestal with the project's name carved on a plate, and its diorama floating above. */
function Monument({ index, total }: { index: number; total: number }) {
  const project = featuredProjects[index]
  const spin = useRef<Group>(null)
  const glowing = useRef<Mesh>(null)
  const angle = monumentAngle(index, total)
  const distance = MONUMENT_DISTANCE
  const lift = useRef(0)
  const accent = accentColor[project.accent]
  useFrame(({ clock }, delta) => {
    if (!spin.current) return
    // walk up to it and the diorama wakes: rises, turns faster, glows
    const near = closeness(spin.current, 12)
    lift.current += (near - lift.current) * Math.min(1, delta * 3)
    spin.current.rotation.y += delta * (0.3 + lift.current * 1.2)
    spin.current.position.y = 2.15 + lift.current * 0.4 + Math.sin(clock.elapsedTime * 1.2 + index) * 0.14
    glow(glowing.current, 0.15 + lift.current * 1.8)
  })
  return (
    // the plate faces out from the island centre, where you walk up from
    <group position={[Math.cos(angle) * distance, 0, Math.sin(angle) * distance]} rotation={[0, Math.atan2(Math.cos(angle), Math.sin(angle)), 0]}>
      <Hotspot onSelect={() => world.explore("work", index)} label={project.title} labelY={3.8}>
        <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.55, 0.72, 1, 6]} />
          <Flat color={stone} outline />
        </mesh>
        <mesh position={[0, 1.04, 0]}>
          <cylinderGeometry args={[0.62, 0.62, 0.08, 6]} />
          <Flat color="#a59a85" outline />
        </mesh>
        <group position={[0, 0.5, 0.66]} rotation={[-0.12, 0, 0]}>
          <mesh>
            <boxGeometry args={[0.82, 0.34, 0.05]} />
            <Flat color="#8d8270" />
          </mesh>
          <Suspense fallback={null}>
            <Text font={FONT} fontSize={0.085} maxWidth={0.74} textAlign="center" position={[0, 0, 0.03]} color={palette.cream} anchorX="center" anchorY="middle" lineHeight={1}>
              {project.title}
            </Text>
          </Suspense>
        </group>
        <group ref={spin} position={[0, 2.15, 0]}>
          {hasDiorama(project.id) ? (
            <Diorama id={project.id} accent={accent} glow={glowing} />
          ) : (
            <mesh ref={glowing} castShadow>
              {monumentShapes[index % monumentShapes.length]}
              <Flat color={accent} emissive={accent} emissiveIntensity={0.12} outline />
            </mesh>
          )}
        </group>
      </Hotspot>
    </group>
  )
}

function WorkDecor() {
  return (
    <>
      {featuredProjects.map((project, i) => <Monument key={project.id} index={i} total={featuredProjects.length} />)}
    </>
  )
}

/* ---------- Journey ---------- */

function Flag() {
  const cloth = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (cloth.current) cloth.current.rotation.y = Math.sin(clock.elapsedTime * 3) * 0.18
  })
  return (
    <Hotspot onSelect={() => world.explore("journey", journeyChronological.length - 1)} label="Where I am now" labelY={6.6}>
      <mesh castShadow position={[0, 2.6, 0]}>
        <cylinderGeometry args={[0.09, 0.11, 5.2, 5]} />
        <Flat color={palette.cream} outline />
      </mesh>
      <group position={[0, 4.6, 0]}>
        <mesh ref={cloth} castShadow position={[0.8, 0, 0]}>
          <boxGeometry args={[1.6, 1, 0.06]} />
          <Flat color={palette.pink} outline />
        </mesh>
      </group>
      <mesh castShadow position={[0, 5.3, 0]}>
        <icosahedronGeometry args={[0.16, 0]} />
        <Flat color={palette.gold} outline />
      </mesh>
    </Hotspot>
  )
}

/** "Jan 2021 - Dec 2024" → "2021"; "Present" → "Now". */
function yearOf(period: string) {
  return period.match(/\d{4}/)?.[0] ?? "Now"
}

/** A mossy stepping stone with its year carved in; it lights up under the bird's feet. */
function Stone({ index, height, title, year, facing }: { index: number; height: number; title: string; year: string; facing: number }) {
  const mesh = useRef<Mesh>(null)
  const top = useRef<Group>(null)
  const lit = useRef(0)
  useFrame((_, delta) => {
    if (!top.current) return
    const on = closeness(top.current, 2.4) > 0.3 ? 1 : 0
    lit.current += (on - lit.current) * Math.min(1, delta * 5)
    glow(mesh.current, lit.current * 1.2)
  })
  const tall = height > 0.55
  return (
    <Hotspot onSelect={() => world.explore("journey", index)} label={title} labelY={height + 1.6}>
      <mesh ref={mesh} castShadow receiveShadow position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.7, 0.8, height, 7]} />
        <Flat color={index % 2 ? "#cfc6b4" : "#b9ae99"} emissive={palette.lime} emissiveIntensity={0} outline />
      </mesh>
      {/* a cap of moss, spilling a little over the edge */}
      <mesh receiveShadow position={[0, height + 0.02, 0]}>
        <cylinderGeometry args={[0.66, 0.72, 0.07, 7]} />
        <Flat color={index % 2 ? "#6f9e58" : "#5f8f4d"} />
      </mesh>
      {[0.9, 2.7, 4.6].map((a) => (
        <mesh key={a} position={[Math.cos(a + index) * 0.62, height - 0.06, Math.sin(a + index) * 0.62]} scale={[1, 0.6, 1]}>
          <icosahedronGeometry args={[0.13, 0]} />
          <Flat color="#5f8f4d" />
        </mesh>
      ))}
      {/* the year, carved on the side facing the path (or on top of the short ones) */}
      <group rotation={[0, facing, 0]}>
        <Suspense fallback={null}>
          {tall ? (
            <Text font={FONT} fontSize={0.2} position={[0, height * 0.5, 0.79]} color="#5d5446" anchorX="center" anchorY="middle">
              {year}
            </Text>
          ) : (
            <Text font={FONT} fontSize={0.22} position={[0, height + 0.065, 0.28]} rotation={[-Math.PI / 2, 0, 0]} color="#2f4a2a" anchorX="center" anchorY="middle">
              {year}
            </Text>
          )}
        </Suspense>
      </group>
      <group ref={top} position={[0, height, 0]} />
    </Hotspot>
  )
}

function JourneyDecor() {
  // one stepping stone per chapter, oldest at the bottom of the path
  const stones = useMemo(() => journeyChronological.map((item, i) => ({ ...journeyStone(Math.min(i, 6)), title: item.title, year: yearOf(item.period) })), [])
  const [fx, fz] = layout.journey.flag
  return (
    <>
      {stones.map((stone, i) => (
        <group key={i} position={[stone.x, 0, stone.z]}>
          <Stone index={i} height={stone.height} title={stone.title} year={stone.year} facing={Math.atan2(stone.x, stone.z)} />
        </group>
      ))}
      <group position={[fx, 2.4, fz]}>
        <mesh castShadow receiveShadow position={[0, -1.2, 0]}>
          <cylinderGeometry args={[1.2, 1.6, 2.4, 7]} />
          <Flat color="#b9ae99" outline />
        </mesh>
        <Flag />
      </group>
    </>
  )
}

/* ---------- Side Quests ---------- */

function Torii() {
  const dusk = useSunset()
  const bell = useRef<Group>(null)
  const swing = useRef(0)
  useFrame(({ clock }, delta) => {
    if (!bell.current) return
    // fly or hop past and the bell rings out
    if (closeness(bell.current, 7) > 0.4) {
      if (swing.current < 0.3) sound.bell()
      swing.current = 1
    }
    swing.current = Math.max(0, swing.current - delta * 0.5)
    bell.current.rotation.z = Math.sin(clock.elapsedTime * 6) * 0.45 * swing.current
  })
  const [x, z] = layout.sidequests.torii
  return (
    <group position={[x, 0, z]}>
      <Hotspot onSelect={() => world.explore("sidequests", 0)} label="Training corner" labelY={4.4}>
        {[-1.5, 1.5].map((px) => (
          <mesh key={px} castShadow position={[px, 1.7, 0]}>
            <cylinderGeometry args={[0.2, 0.24, 3.4, 6]} />
            <Flat color={palette.pink} outline />
          </mesh>
        ))}
        <mesh castShadow position={[0, 2.9, 0]}>
          <boxGeometry args={[3.6, 0.22, 0.3]} />
          <Flat color={palette.pink} outline />
        </mesh>
        <mesh castShadow position={[0, 3.55, 0]}>
          <boxGeometry args={[4.4, 0.3, 0.45]} />
          <Flat color={palette.forest} outline />
        </mesh>
        {/* paper lanterns hanging from the ends of the top beam */}
        {[-1.95, 1.95].map((lx) => (
          <group key={lx} position={[lx, 3.4, 0]}>
            <mesh position={[0, -0.15, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.3, 3]} />
              <Flat color={palette.forest} />
            </mesh>
            <mesh position={[0, -0.45, 0]}>
              <cylinderGeometry args={[0.15, 0.15, 0.32, 8]} />
              <Flat color="#ffe2a8" emissive="#ffb85c" emissiveIntensity={dusk ? 4.5 : 2.2} />
            </mesh>
            {[-0.28, -0.62].map((cy) => (
              <mesh key={cy} position={[0, cy, 0]}>
                <cylinderGeometry args={[0.1, 0.1, 0.04, 8]} />
                <Flat color={palette.forest} />
              </mesh>
            ))}
          </group>
        ))}
        {/* a little bell hanging from the lower beam */}
        <group ref={bell} position={[0, 2.78, 0]}>
          <mesh position={[0, -0.25, 0]}>
            <cylinderGeometry args={[0.015, 0.015, 0.5, 4]} />
            <Flat color={palette.cream} />
          </mesh>
          <mesh castShadow position={[0, -0.6, 0]}>
            <coneGeometry args={[0.2, 0.3, 7]} />
            <Flat color={palette.gold} emissive={palette.gold} emissiveIntensity={0.15} outline />
          </mesh>
        </group>
      </Hotspot>
    </group>
  )
}

type Book = { x: number; y: number; w: number; h: number; color: string }

/** Every spine on the shelf in one draw call (bar the one that slides out). */
function Books({ books, skip }: { books: Book[]; skip: number }) {
  const mesh = useRef<InstancedMesh>(null)
  const shown = useMemo(() => books.filter((_, i) => i !== skip), [books, skip])
  useLayoutEffect(() => {
    const instanced = mesh.current
    if (!instanced) return
    const dummy = new Object3D()
    const color = new Color()
    shown.forEach((book, i) => {
      dummy.position.set(book.x, book.y, 0)
      dummy.scale.set(book.w, book.h, 0.42)
      dummy.updateMatrix()
      instanced.setMatrixAt(i, dummy.matrix)
      instanced.setColorAt(i, color.set(book.color))
    })
    instanced.instanceMatrix.needsUpdate = true
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true
    instanced.computeBoundingSphere()
  }, [shown])
  return (
    <instancedMesh ref={mesh} args={[undefined, instanceColored, shown.length]} receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
    </instancedMesh>
  )
}

function Bookshelf() {
  const books = useMemo(() => {
    const random = seeded(7)
    const colors = [palette.pink, palette.sky, palette.gold, palette.lime, palette.cream, "#3f7d55"]
    return [0, 1, 2].flatMap((shelf) => {
      let x = -0.85
      const row: Book[] = []
      while (x < 0.75) {
        const w = 0.14 + random() * 0.12
        const h = 0.45 + random() * 0.2
        row.push({ x: x + w / 2, y: 0.2 + shelf * 0.8 + h / 2, w, h, color: colors[Math.floor(random() * colors.length)] })
        x += w + 0.03
      }
      return row
    })
  }, [])
  // one book slides out to say "read me" when the bird comes close
  const pick = Math.floor(books.length / 2)
  const pulled = useRef<Mesh>(null)
  const out = useRef(0)
  useFrame((_, delta) => {
    if (!pulled.current) return
    const near = closeness(pulled.current, 7) > 0.2 ? 1 : 0
    out.current += (near - out.current) * Math.min(1, delta * 4)
    pulled.current.position.z = out.current * 0.22
    pulled.current.rotation.x = -out.current * 0.12
  })
  const { at, angle } = layout.sidequests.bookshelf
  return (
    <group position={[at[0], 0, at[1]]} rotation={[0, angle, 0]}>
      <Hotspot onSelect={() => world.explore("sidequests", 1)} label="The shelf" labelY={3.3}>
        <mesh castShadow position={[0, 1.25, -0.28]}>
          <boxGeometry args={[2, 2.5, 0.08]} />
          <Flat color={wood} outline />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} castShadow position={[side * 0.96, 1.25, 0]}>
            <boxGeometry args={[0.08, 2.5, 0.6]} />
            <Flat color={wood} outline />
          </mesh>
        ))}
        {[0.1, 0.9, 1.7, 2.46].map((y) => (
          <mesh key={y} castShadow receiveShadow position={[0, y, 0]}>
            <boxGeometry args={[2, 0.08, 0.6]} />
            <Flat color={wood} outline />
          </mesh>
        ))}
        <Books books={books} skip={pick} />
        <mesh ref={pulled} position={[books[pick].x, books[pick].y, 0]}>
          <boxGeometry args={[books[pick].w, books[pick].h, 0.42]} />
          <Flat color={books[pick].color} />
        </mesh>
      </Hotspot>
    </group>
  )
}

const cubeFaceColors = [palette.pink, palette.sky, palette.cream, palette.gold, palette.lime, "#3f7d55"]

type Move = { axis: "x" | "y" | "z"; layer: number; turn: number }
const axes = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) }
const MOVE_TIME = 0.22
const GAP = 0.52

/** One cubie's geometry, its outer faces painted (the inside is dark plastic). */
function cubieGeometry(x: number, y: number, z: number) {
  const part = new BoxGeometry(0.48, 0.48, 0.48)
  const outer = [x === 1, x === -1, y === 1, y === -1, z === 1, z === -1] // +x, -x, +y, -y, +z, -z
  const colors = new Float32Array(part.attributes.position.count * 3)
  const color = new Color()
  outer.forEach((isOuter, face) => {
    color.set(isOuter ? cubeFaceColors[face] : "#173a2c")
    for (let v = 0; v < 4; v++) colors.set([color.r, color.g, color.b], (face * 4 + v) * 3)
  })
  part.setAttribute("color", new BufferAttribute(colors, 3))
  return part
}

/**
 * A working Rubik's cube. Come close and it gets excited; land by it and it scrambles
 * itself with a few real layer turns, then solves them back.
 */
function RubiksCube() {
  const group = useRef<Group>(null)
  const cubies = useRef<(Mesh | null)[]>([])
  const excite = useRef(0)
  const play = useRef({ queue: [] as Move[], move: null as Move | null, t: 0, from: [] as { position: Vector3; quaternion: Quaternion }[], cooldown: 0, wasNear: false })
  const parts = useMemo(() => {
    const list: { home: [number, number, number]; geometry: BoxGeometry }[] = []
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      list.push({ home: [x * GAP, y * GAP, z * GAP], geometry: cubieGeometry(x, y, z) })
    }
    return list
  }, [])
  useEffect(() => () => parts.forEach((part) => part.geometry.dispose()), [parts])
  const turn = useMemo(() => new Quaternion(), [])

  useFrame(({ clock }, delta) => {
    if (!group.current) return
    const dt = Math.min(delta, 0.05)
    const near = closeness(group.current, 9)
    excite.current += (near - excite.current) * Math.min(1, dt * 3)
    const t = clock.elapsedTime
    group.current.rotation.y += dt * (0.35 + excite.current * 1.6)
    group.current.rotation.x = 0.5 + Math.sin(t * 0.5) * 0.15
    group.current.position.y = 2.4 + excite.current * 0.3 + Math.sin(t * (1.1 + excite.current * 2)) * 0.15

    const p = play.current
    p.cooldown = Math.max(0, p.cooldown - dt)
    // the bird arrives: scramble seven turns, then undo them in reverse
    const close = near > 0.6
    if (close && !p.wasNear && p.cooldown === 0 && !p.move && !p.queue.length) {
      const random = seeded(Math.floor(t * 1000))
      const scramble: Move[] = Array.from({ length: 7 }, () => ({
        axis: (["x", "y", "z"] as const)[Math.floor(random() * 3)],
        layer: Math.floor(random() * 3) - 1,
        turn: random() > 0.5 ? 1 : -1,
      }))
      const solve = [...scramble].reverse().map((move) => ({ ...move, turn: -move.turn }))
      p.queue = [...scramble, ...solve]
      p.cooldown = 12
    }
    p.wasNear = close

    if (!p.move && p.queue.length) {
      p.move = p.queue.shift() ?? null
      p.t = 0
      p.from = cubies.current.map((cubie) => ({ position: cubie?.position.clone() ?? new Vector3(), quaternion: cubie?.quaternion.clone() ?? new Quaternion() }))
    }
    const move = p.move
    if (!move) return
    p.t = Math.min(1, p.t + dt / MOVE_TIME)
    const angle = (Math.PI / 2) * move.turn * (0.5 - Math.cos(Math.PI * p.t) / 2)
    turn.setFromAxisAngle(axes[move.axis], angle)
    cubies.current.forEach((cubie, i) => {
      const from = p.from[i]
      if (!cubie || !from) return
      if (Math.round(from.position[move.axis] / GAP) !== move.layer) return
      cubie.position.copy(from.position).applyQuaternion(turn)
      cubie.quaternion.copy(turn).multiply(from.quaternion)
      if (p.t === 1) {
        // snap back onto the grid so rounding never builds up
        cubie.position.set(Math.round(cubie.position.x / GAP) * GAP, Math.round(cubie.position.y / GAP) * GAP, Math.round(cubie.position.z / GAP) * GAP)
        cubie.quaternion.normalize()
      }
    })
    if (p.t === 1) p.move = null
  })

  const [x, z] = layout.sidequests.cube
  return (
    <group position={[x, 0, z]}>
      <Hotspot onSelect={() => world.explore("sidequests", 2)} label="Hobbies" labelY={3.6}>
        <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.8, 1, 1, 6]} />
          <Flat color={palette.cream} outline />
        </mesh>
        <group ref={group} position={[0, 2.4, 0]}>
          {parts.map((part, i) => (
            <mesh key={i} ref={(mesh) => { cubies.current[i] = mesh }} geometry={part.geometry} material={vertexColored} position={part.home} />
          ))}
        </group>
      </Hotspot>
    </group>
  )
}

function SideQuestDecor() {
  return (
    <>
      <Torii />
      <Bookshelf />
      <RubiksCube />
    </>
  )
}

/* ---------- Post Office ---------- */

function Mailbox() {
  const flag = useRef<Group>(null)
  const up = useRef(0)
  useFrame(({ clock }, delta) => {
    if (!flag.current) return
    // the flag pops up when the bird comes by with something to say, or the postmaster just posted a letter
    const near = closeness(flag.current, 8) > 0.15 || clock.elapsedTime < mailFlag.until ? 1 : 0
    up.current += (near - up.current) * Math.min(1, delta * 5)
    flag.current.rotation.z = -1.3 + up.current * 1.3
  })
  const [x, z] = layout.postoffice.mailbox
  return (
    <group position={[x, 0, z]}>
      <Hotspot onSelect={() => world.explore("postoffice", 1)} label="Get in touch" labelY={3.6}>
        <mesh castShadow position={[0, 0.9, 0]}>
          <boxGeometry args={[0.24, 1.8, 0.24]} />
          <Flat color={wood} outline />
        </mesh>
        <mesh castShadow position={[0, 2.1, 0]}>
          <boxGeometry args={[0.9, 0.7, 1.4]} />
          <Flat color={palette.gold} outline />
        </mesh>
        <mesh castShadow position={[0, 2.45, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.45, 0.45, 1.4, 8, 1, false, 0, Math.PI]} />
          <Flat color={palette.gold} outline />
        </mesh>
        <mesh position={[0, 2.25, 0.71]}>
          <boxGeometry args={[0.6, 0.06, 0.02]} />
          <Flat color={palette.forest} outline />
        </mesh>
        <group ref={flag} position={[0.48, 2.2, -0.3]}>
          <mesh castShadow position={[0, 0.4, 0]}>
            <boxGeometry args={[0.06, 0.8, 0.06]} />
            <Flat color={palette.pink} outline />
          </mesh>
          <mesh castShadow position={[0, 0.7, 0.2]}>
            <boxGeometry args={[0.06, 0.3, 0.4]} />
            <Flat color={palette.pink} outline />
          </mesh>
        </group>
      </Hotspot>
    </group>
  )
}

function Letters() {
  const topLetter = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (!topLetter.current) return
    // the top letter flutters in the bird's wingwash
    const near = closeness(topLetter.current, 5)
    topLetter.current.rotation.x = Math.sin(clock.elapsedTime * 18) * 0.12 * near
    topLetter.current.position.y = 0.26 + near * 0.06
  })
  const [x, z] = layout.postoffice.letters
  return (
    <group position={[x, 0, z]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={i === 2 ? topLetter : undefined} castShadow position={[0, 0.06 + i * 0.1, 0]} rotation={[0, i * 0.3, 0]}>
          <boxGeometry args={[0.8, 0.08, 0.55]} />
          <Flat color={i % 2 ? palette.cream : "#ebe2cc"} />
        </mesh>
      ))}
    </group>
  )
}

/** Where the penguin stands in the world, and how tall it is (for the belly-slide trigger). */
const penguinSpot = (() => {
  const island = islandById.postoffice
  const [px, pz] = layout.postoffice.penguin
  return { x: island.position[0] + px * island.decorScale, z: island.position[2] + pz * island.decorScale, top: island.position[1] + 2.05 * PENGUIN_SCALE * island.decorScale }
})()
const SLIDE_TIME = 2.2

/* ---------- the postmaster ---------- */

type XZ = readonly [number, number]
/** Where the penguin stands to do each job (Post Office decor coordinates). */
const penguinStops = {
  home: layout.postoffice.penguin as XZ,
  pile: [0.95, 1.55] as XZ,
  mailbox: [-1.2, 0.15] as XZ,
  board: [0.4, -2.55] as XZ,
}
/** Which way it faces at each stop (radians about Y; the penguin faces +Z). */
const facingAt = (to: XZ, from: XZ) => Math.atan2(to[0] - from[0], to[1] - from[1])
const WADDLE_SPEED = 1.15

type Errand = { route: XZ[]; jobs: ("pick" | "post" | "pin" | "home")[]; note?: Note }

/**
 * The Post Office penguin is the postmaster. Standing about it looks round, preens,
 * waves at the bird when it lands nearby and now and then slips (and recovers).
 * Every so often it fetches a letter from the pile and posts it (the mailbox flag
 * pops up); when a visitor sends a guestbook note, it carries it to the board and
 * pins it up. Land on its head and it still flops onto its belly and toboggans off.
 * With reduced motion it only waves, and notes go straight onto the board.
 */
function Postmaster({ calm }: { calm: boolean }) {
  const walker = useRef<Group>(null)
  const slide = useRef<Group>(null)
  const pose = useRef<PenguinPose>(restingPose())
  const state = useRef({
    x: penguinStops.home[0], z: penguinStops.home[1], heading: -0.4,
    slideT: -1, cooldown: 0,
    idle: 4, act: "" as "" | "look" | "preen" | "slip", actT: 0, lookTo: 0,
    errandIn: 18, errand: null as Errand | null, leg: 0, job: 0, jobT: -1,
    waveT: 0, wasGrounded: false,
  })

  useFrame(({ clock }, delta) => {
    const s = state.current
    const p = pose.current
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime

    // a bird landing nearby gets a big wave (the one thing it still does with reduced motion)
    const grounded = flightInfo.grounded
    const birdNear = Math.hypot(birdPosition.x - penguinSpot.x, birdPosition.z - penguinSpot.z) < 9
    if (grounded && !s.wasGrounded && birdNear) s.waveT = 1.8
    s.wasGrounded = grounded
    s.waveT = Math.max(0, s.waveT - dt)
    p.wave = Math.min(1, s.waveT * 2)

    if (calm) {
      // notes go straight up on the board
      const note = postmaster.queue.shift()
      if (note) postmaster.pin(note)
      return
    }

    // ---------- belly-slide: land on its head (only while it's home and standing about) ----------
    s.cooldown = Math.max(0, s.cooldown - dt)
    const atHome = !s.errand
    const onTop = atHome && grounded
      && Math.hypot(birdPosition.x - penguinSpot.x, birdPosition.z - penguinSpot.z) < 1.4
      && Math.abs(birdPosition.y - (penguinSpot.top + 0.66)) < 0.6
    if (onTop && s.slideT < 0 && s.cooldown === 0) {
      s.slideT = 0
      s.cooldown = SLIDE_TIME + 3
      s.act = ""
      nudge.hop = true // the bird gets bounced off
      sound.bump()
    }
    const g = slide.current
    if (g && s.slideT >= 0) {
      s.slideT += dt / SLIDE_TIME
      const u = Math.min(1, s.slideT)
      // tip forward, slide out and round, stand up again
      const tip = Math.sin(Math.PI * Math.min(1, u * 1.25))
      g.rotation.x = tip * 1.3
      g.position.z = Math.sin(Math.PI * u) * 2.2
      g.position.y = tip * 0.35
      g.rotation.y = Math.sin(Math.PI * u) * 0.8
      if (u >= 1) {
        s.slideT = -1
        g.rotation.set(0, 0, 0)
        g.position.set(0, 0, 0)
      }
      return
    }

    // ---------- errands ----------
    if (!s.errand && s.act === "") {
      const note = postmaster.queue.shift()
      s.errandIn -= dt
      if (note) {
        s.errand = { route: [penguinStops.pile, penguinStops.board, penguinStops.home], jobs: ["pick", "pin", "home"], note }
      } else if (s.errandIn <= 0) {
        s.errand = { route: [penguinStops.pile, penguinStops.mailbox, penguinStops.home], jobs: ["pick", "post", "home"] }
      }
      if (s.errand) {
        s.leg = 0
        s.jobT = -1
        s.errandIn = 35 + Math.random() * 25
      }
    }

    p.walk = 0
    p.watch = !s.errand
    if (s.errand) {
      const errand = s.errand
      const target = errand.route[s.leg]
      if (s.jobT < 0) {
        // waddle to the next stop
        const dx = target[0] - s.x
        const dz = target[1] - s.z
        const distance = Math.hypot(dx, dz)
        if (distance > 0.05) {
          const step = Math.min(distance, WADDLE_SPEED * dt)
          s.x += (dx / distance) * step
          s.z += (dz / distance) * step
          const want = Math.atan2(dx, dz)
          s.heading += Math.atan2(Math.sin(want - s.heading), Math.cos(want - s.heading)) * Math.min(1, dt * 6)
          p.walk = 1
        } else {
          s.jobT = 0
        }
      } else {
        // do the job at this stop
        const job = errand.jobs[s.leg]
        const faceTo = job === "post" ? [-2, 0] as XZ : job === "pin" ? [0.4, -3.4] as XZ : job === "pick" ? layout.postoffice.letters : null
        if (faceTo) {
          const want = facingAt(faceTo, [s.x, s.z])
          s.heading += Math.atan2(Math.sin(want - s.heading), Math.cos(want - s.heading)) * Math.min(1, dt * 5)
        }
        s.jobT += dt
        const length = job === "home" ? 0.4 : 1.3
        const u = Math.min(1, s.jobT / length)
        p.reach = job === "home" ? 0 : Math.sin(Math.PI * u)
        if (job === "pick" && u > 0.5) p.carry = true
        if (job === "post" && u > 0.5 && p.carry) {
          p.carry = false
          mailFlag.until = t + 6
          sound.chirp()
        }
        if (job === "pin" && u > 0.5 && p.carry) {
          p.carry = false
          if (errand.note) postmaster.pin(errand.note)
          sound.pickup()
        }
        if (u >= 1) {
          s.jobT = -1
          p.reach = 0
          s.leg++
          if (s.leg >= errand.route.length) {
            s.errand = null
            s.heading = -0.4
          }
        }
      }
    } else if (s.waveT <= 0) {
      // ---------- standing about: look round, preen, the odd slip ----------
      if (s.act === "") {
        s.idle -= dt
        if (s.idle <= 0) {
          const roll = Math.random()
          s.act = roll < 0.45 ? "look" : roll < 0.85 ? "preen" : "slip"
          s.actT = 0
          s.lookTo = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.6)
          s.idle = 4 + Math.random() * 5
        }
      } else {
        s.actT += dt
        const length = s.act === "look" ? 2.4 : s.act === "preen" ? 2 : 1.6
        const u = Math.min(1, s.actT / length)
        const bell = Math.sin(Math.PI * u)
        p.look = s.act === "look" ? s.lookTo * bell : 0
        p.watch = s.act !== "look"
        p.preen = s.act === "preen" ? bell : 0
        p.slip = s.act === "slip" ? u : 0
        if (s.act === "slip" && s.actT < dt * 1.5) sound.bump()
        if (u >= 1) {
          s.act = ""
          p.look = p.preen = p.slip = 0
        }
      }
    }

    const w = walker.current
    if (w) {
      w.position.set(s.x, 0, s.z)
      w.rotation.y = s.heading
    }
  })

  return (
    <group ref={walker} position={[penguinStops.home[0], 0, penguinStops.home[1]]} rotation={[0, -0.4, 0]}>
      <group ref={slide}>
        <Penguin scale={PENGUIN_SCALE} watch pose={pose} />
      </group>
    </group>
  )
}

/** Notes from visitors, pinned up as postcards (or prompts to write one, until there are some). */
const postcards = (guestbookComments.length
  ? guestbookComments.slice(0, 4).map((note) => ({ title: `${note.emoji} ${note.name}`, body: note.message }))
  : guestbookPrompts.slice(0, 4).map((prompt) => ({ title: `${prompt.emoji} ${prompt.name}`, body: prompt.message })))
const postcardTints = [palette.cream, "#f6e7c8", "#eaf1dc", "#f3dfe4"]
const stampColors = [palette.pink, palette.sky, palette.gold, palette.lime]

function PostcardBoard() {
  const [bx, bz] = layout.postoffice.board
  // notes sent this visit go up first, pinned by the postmaster
  const pinned = usePinnedNotes()
  const cards = [...pinned.map((note) => ({ title: `${note.emoji} ${note.name}`, body: note.message })), ...postcards].slice(0, 4)
  return (
    <group position={[bx, 0, bz]}>
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} castShadow position={[x, 0.9, 0]}>
          <boxGeometry args={[0.12, 1.8, 0.12]} />
          <Flat color={wood} outline />
        </mesh>
      ))}
      <mesh castShadow receiveShadow position={[0, 1.55, 0]}>
        <boxGeometry args={[1.9, 1.15, 0.08]} />
        <Flat color="#b58a5c" outline />
      </mesh>
      <mesh position={[0, 2.2, 0.02]}>
        <boxGeometry args={[2.05, 0.14, 0.16]} />
        <Flat color={palette.forest} outline />
      </mesh>
      <Suspense fallback={null}>
        <Text font={FONT} fontSize={0.09} position={[0, 2.2, 0.11]} color={palette.cream} anchorX="center" anchorY="middle">
          {guestbookComments.length || pinned.length ? "Notes from visitors" : "Write me a postcard"}
        </Text>
        {cards.map((card, i) => {
          const cx = (i % 2 ? 0.43 : -0.43)
          const cy = i < 2 ? 1.8 : 1.3
          return (
            <group key={i} position={[cx, cy, 0.05]} rotation={[0, 0, ((i * 37) % 7 - 3) * 0.02]}>
              <mesh>
                <boxGeometry args={[0.78, 0.44, 0.015]} />
                <Flat color={postcardTints[i % postcardTints.length]} />
              </mesh>
              <mesh position={[0.31, 0.15, 0.012]}>
                <boxGeometry args={[0.1, 0.1, 0.01]} />
                <Flat color={stampColors[i % stampColors.length]} />
              </mesh>
              <Text font={FONT} fontSize={0.05} maxWidth={0.6} position={[-0.35, 0.17, 0.012]} color={palette.forest} anchorX="left" anchorY="top">
                {card.title}
              </Text>
              <Text fontSize={0.038} maxWidth={0.7} lineHeight={1.2} position={[-0.35, 0.08, 0.012]} color="#3d4a40" anchorX="left" anchorY="top">
                {card.body}
              </Text>
            </group>
          )
        })}
      </Suspense>
    </group>
  )
}

function PostOfficeDecor({ calm }: { calm: boolean }) {
  return (
    <>
      <Mailbox />
      <Hotspot onSelect={() => world.explore("postoffice", 0)} label="Sign the guestbook" labelY={2.2}>
        <Postmaster calm={calm} />
      </Hotspot>
      <Letters />
      <PostcardBoard />
    </>
  )
}

const decor: Record<Island["id"], (props: { calm: boolean }) => ReactNode> = {
  hub: HubDecor,
  work: WorkDecor,
  journey: JourneyDecor,
  sidequests: SideQuestDecor,
  postoffice: PostOfficeDecor,
}

export function Islands({ labels = true, calm = false, life = true }: { labels?: boolean; calm?: boolean; life?: boolean }) {
  return (
    <>
      {islands.map((island) => {
        const Decor = decor[island.id]
        return (
          <IslandBase key={island.id} island={islandById[island.id]} labels={labels} calm={calm}>
            <Decor calm={calm} />
          </IslandBase>
        )
      })}
      <Scatter />
      <Forest />
      <Underneath />
      {life && !calm && <Wildlife />}
      <Wind calm={calm} />
    </>
  )
}
