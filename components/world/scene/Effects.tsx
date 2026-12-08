"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Color, DoubleSide, Object3D, type InstancedMesh, type MeshBasicMaterial } from "three"

import { CAPACITY, flightInfo, particles, type ParticleKind } from "@/components/world/fx"
import { birdPosition } from "@/components/world/scene/Flight"

const STREAKS = 36
const confettiColors = ["#f3b3c4", "#ffd98a", "#c8ec7c", "#9fd2ee", "#f7f3e8"].map((c) => new Color(c))
// streaks live in a tube around the bird, in its own frame: [angle, radius, along]
const lanes = Array.from({ length: STREAKS }, () => [Math.random() * Math.PI * 2, 1.6 + Math.random() * 4.5, Math.random() * 30])

/** Landing dust, loose feathers, race sparkles, and wind streaks at full speed. */
export function Effects({ reducedMotion }: { reducedMotion: boolean }) {
  const meshes = useRef<Record<ParticleKind, InstancedMesh | null>>({ dust: null, feather: null, spark: null, confetti: null, wisp: null })
  const streaks = useRef<InstancedMesh>(null)
  const streakMaterial = useRef<MeshBasicMaterial>(null)
  const dummy = useMemo(() => new Object3D(), [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime

    for (const kind of ["dust", "feather", "spark", "confetti", "wisp"] as const) {
      const mesh = meshes.current[kind]
      const list = particles[kind]
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i]
        p.age += dt
        if (p.age >= p.life) { list.splice(i, 1); continue }
        if (kind === "dust" || kind === "wisp") {
          // puffs out, slows, drifts up a little
          const drag = Math.exp(-4 * dt)
          p.vx *= drag; p.vz *= drag; p.vy *= Math.exp(-1.5 * dt)
        } else if (kind === "confetti") {
          // flutters down, drifting sideways
          p.vy = Math.max(p.vy - 7 * dt, -1.6)
          p.vx += Math.sin(t * 3 + p.seed) * 2 * dt
          const drag = Math.exp(-1.2 * dt)
          p.vx *= drag; p.vz *= drag
        } else if (kind === "feather") {
          // see-saws down like a real feather
          p.vx = Math.sin(t * 2.4 + p.seed) * 0.9
          p.vz = Math.cos(t * 1.9 + p.seed) * 0.5
          p.vy = Math.max(p.vy - 3 * dt, -0.7)
        } else {
          p.vy -= 4 * dt
          const drag = Math.exp(-2 * dt)
          p.vx *= drag; p.vz *= drag
        }
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
      }
      if (!mesh) continue
      for (let i = 0; i < CAPACITY; i++) {
        const p = list[i]
        if (!p) {
          dummy.scale.setScalar(0)
        } else {
          const k = p.age / p.life
          dummy.position.set(p.x, p.y, p.z)
          if (kind === "confetti") {
            dummy.rotation.set(t * p.spin + p.seed, p.seed * 2, t * p.spin * 0.7)
            dummy.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1)
            mesh.setColorAt(i, confettiColors[Math.floor(p.seed * 7) % confettiColors.length])
          } else if (kind === "feather") {
            dummy.rotation.set(Math.sin(t * 3 + p.seed) * 0.8, p.seed + t * p.spin * 0.2, Math.cos(t * 2.6 + p.seed) * 0.6)
            dummy.scale.setScalar(k > 0.85 ? (1 - k) / 0.15 : 1)
          } else {
            dummy.rotation.set(p.seed, p.seed + t * p.spin, 0)
            // dust swells as it fades; sparks just shrink
            dummy.scale.setScalar(kind === "dust" || kind === "wisp" ? p.size * (1 + k * 2.5) * (1 - k) * 1.6 : p.size * (1 - k))
          }
        }
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }

    // wind streaks rush past when you're really moving
    const mesh = streaks.current
    const material = streakMaterial.current
    if (!mesh || !material) return
    const amount = reducedMotion || !flightInfo.active || flightInfo.grounded ? 0 : Math.min(1, Math.max(0, (flightInfo.speed - 12) / 9))
    material.opacity = amount * 0.55
    mesh.visible = amount > 0.01
    if (!mesh.visible) return
    const fx = -Math.sin(flightInfo.heading)
    const fz = -Math.cos(flightInfo.heading)
    const rx = -fz
    const rz = fx
    lanes.forEach((lane, i) => {
      lane[2] -= flightInfo.speed * 1.6 * dt
      if (lane[2] < -12) { lane[2] += 30; lane[0] = Math.random() * Math.PI * 2 }
      const side = Math.cos(lane[0]) * lane[1]
      const up = Math.sin(lane[0]) * lane[1] * 0.7
      dummy.position.set(
        birdPosition.x + fx * lane[2] + rx * side,
        birdPosition.y + up + 0.6,
        birdPosition.z + fz * lane[2] + rz * side,
      )
      dummy.rotation.set(0, flightInfo.heading, 0)
      dummy.scale.set(1, 1, 0.6 + amount)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={(node) => { meshes.current.dust = node }} args={[undefined, undefined, CAPACITY]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#e9dcc0" flatShading roughness={1} />
      </instancedMesh>
      {/* wisps: the wake you leave skimming the cloud sea */}
      <instancedMesh ref={(node) => { meshes.current.wisp = node }} args={[undefined, undefined, CAPACITY]} frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#ffffff" emissive="#eef3fa" emissiveIntensity={0.5} flatShading roughness={1} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={(node) => { meshes.current.feather = node }} args={[undefined, undefined, CAPACITY]} frustumCulled={false} castShadow>
        <boxGeometry args={[0.07, 0.015, 0.34]} />
        <meshStandardMaterial color="#5a9a6c" flatShading roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={(node) => { meshes.current.spark = node }} args={[undefined, undefined, CAPACITY]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#ffd98a" emissive="#e1aa66" emissiveIntensity={3} flatShading />
      </instancedMesh>
      <instancedMesh ref={(node) => { meshes.current.confetti = node }} args={[undefined, undefined, CAPACITY]} frustumCulled={false}>
        <boxGeometry args={[0.22, 0.02, 0.14]} />
        <meshStandardMaterial flatShading roughness={0.6} side={DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={streaks} args={[undefined, undefined, STREAKS]} frustumCulled={false}>
        <boxGeometry args={[0.025, 0.025, 2.6]} />
        <meshBasicMaterial ref={streakMaterial} color="#ffffff" transparent opacity={0} depthWrite={false} />
      </instancedMesh>
    </>
  )
}
