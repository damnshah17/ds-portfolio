"use client"

import { useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { AdditiveBlending, CanvasTexture, type Group, type Sprite } from "three"

import { palette } from "@/components/world/islands"
import { featherSpots, feathers, useFeathers } from "@/components/world/feathers"
import { emit } from "@/components/world/fx"
import { sound } from "@/components/world/audio"
import { birdPosition } from "@/components/world/scene/Flight"

const PICKUP_RANGE = 2
/** Within this range a feather throws off the odd sparkle, so you can home in on it. */
const SPARKLE_RANGE = 40

/** A soft round glow, drawn once and shared by every feather's halo. */
function glowTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 64
  const g = canvas.getContext("2d")
  if (g) {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, "rgba(255,236,170,1)")
    gradient.addColorStop(0.35, "rgba(255,200,90,0.45)")
    gradient.addColorStop(1, "rgba(255,180,60,0)")
    g.fillStyle = gradient
    g.fillRect(0, 0, 64, 64)
  }
  return new CanvasTexture(canvas)
}

/** One golden feather, turning slowly and bobbing; fly or walk into it to pick it up. */
function GoldenFeather({ id, index, glow }: { id: string; index: number; glow: CanvasTexture }) {
  const group = useRef<Group>(null)
  const halo = useRef<Sprite>(null)
  const spot = featherSpots[index]
  const taken = useRef(false)
  const nextSparkle = useRef(0)
  useFrame(({ clock }) => {
    const g = group.current
    if (!g || taken.current) return
    const t = clock.elapsedTime
    g.rotation.y = t * 1.4 + index
    g.position.set(spot.position.x, spot.position.y + Math.sin(t * 2 + index) * 0.2, spot.position.z)
    const distance = g.position.distanceTo(birdPosition)
    // a halo that grows with distance, so it stays a readable dot from ~25 units away
    halo.current?.scale.setScalar((2.2 + Math.min(distance, 60) * 0.06) * (1 + Math.sin(t * 3 + index) * 0.12))
    if (distance < SPARKLE_RANGE && t > nextSparkle.current) {
      nextSparkle.current = t + 0.35
      emit("spark", g.position.x, g.position.y, g.position.z, 2, 0.7)
    }
    if (g.position.distanceTo(birdPosition) < PICKUP_RANGE) {
      taken.current = true
      feathers.collect(id)
      sound.pickup()
      emit("spark", g.position.x, g.position.y, g.position.z, 16, 1.6)
    }
  })
  return (
    <group ref={group} position={spot.position.toArray()}>
      <sprite ref={halo}>
        <spriteMaterial map={glow} blending={AdditiveBlending} depthWrite={false} fog={false} transparent opacity={0.85} />
      </sprite>
      <group rotation={[0, 0, 0.5]}>
        {/* the vane, then the quill */}
        <mesh scale={[0.22, 0.75, 0.05]}>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color={palette.gold} emissive="#ffb347" emissiveIntensity={1.8} flatShading roughness={0.4} />
        </mesh>
        <mesh position={[0, -0.85, 0]}>
          <cylinderGeometry args={[0.025, 0.015, 0.4, 4]} />
          <meshStandardMaterial color="#fff2c4" emissive="#ffd98a" emissiveIntensity={1} />
        </mesh>
      </group>
    </group>
  )
}

export function GoldenFeathers() {
  const found = useFeathers()
  const glow = useMemo(() => glowTexture(), [])
  return (
    <>
      {featherSpots.map((spot, i) => (found.includes(spot.id) ? null : <GoldenFeather key={spot.id} id={spot.id} index={i} glow={glow} />))}
    </>
  )
}
