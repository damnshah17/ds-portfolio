"use client"

import { useLayoutEffect, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Object3D, type Group, type InstancedMesh } from "three"

import { CLOUD_SEA_Y, WRECK_HEADING, WRECK_POSITION } from "@/components/world/cloudsea"
import { fadeNearCamera } from "@/components/world/scene/Sky"
import { Flat, seeded } from "@/components/world/scene/lowpoly"
import { useQuality } from "@/components/world/quality"

const SEA_RADIUS = 240

/** Puff layout, seeded once: a sea of flattened cloud tops filling a big disc. */
function puffs(count: number) {
  const random = seeded(907)
  return Array.from({ length: count }, () => {
    const r = Math.sqrt(random()) * SEA_RADIUS
    const a = random() * Math.PI * 2
    const size = 7 + random() * 7
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: CLOUD_SEA_Y - 2.4 + random() * 2.2, sx: size, sy: 2.4 + random() * 2.2, sz: size * (0.7 + random() * 0.5), ry: random() * Math.PI }
  })
}

const dummy = new Object3D()

/**
 * The sea of clouds far below the islands: white, puffy, drifting very slowly, with a
 * flat layer under the puffs so there's never a hole through to nothing. Dive in for a
 * white-out (drawn by the DOM overlay) and an updraft lifts you back out.
 */
export function CloudSea({ calm }: { calm: boolean }) {
  const high = useQuality() === "high"
  const count = high ? 320 : 170
  const mesh = useRef<InstancedMesh>(null)
  const drift = useRef<Group>(null)

  useLayoutEffect(() => {
    const instanced = mesh.current
    if (!instanced) return
    puffs(count).forEach((puff, i) => {
      dummy.position.set(puff.x, puff.y, puff.z)
      dummy.scale.set(puff.sx, puff.sy, puff.sz)
      dummy.rotation.set(0, puff.ry, 0)
      dummy.updateMatrix()
      instanced.setMatrixAt(i, dummy.matrix)
    })
    instanced.instanceMatrix.needsUpdate = true
    instanced.computeBoundingSphere()
  }, [count])

  useFrame((_, delta) => {
    // the whole sea turns very slowly round the islands: drift for one draw call
    if (drift.current && !calm) drift.current.rotation.y += Math.min(delta, 0.05) * 0.004
  })

  return (
    <group>
      <group ref={drift}>
        <instancedMesh key={count} ref={mesh} args={[undefined, undefined, count]} receiveShadow>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial
            color="#fbfcff"
            emissive="#e4ecf8"
            emissiveIntensity={0.45}
            flatShading
            roughness={1}
            transparent
            toneMapped={false}
            onBeforeCompile={fadeNearCamera}
          />
        </instancedMesh>
      </group>
      {/* the floor of the sea, out to the horizon */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, CLOUD_SEA_Y - 2.2, 0]}>
        <circleGeometry args={[700, 48]} />
        <meshBasicMaterial color="#f1f5fa" toneMapped={false} />
      </mesh>
      <Wreck />
    </group>
  )
}

/** The secret down here: an old wooden glider, nose-down in the clouds. */
function Wreck() {
  const wood = "#8a5a33"
  const dark = "#5e3d22"
  const canvas = "#e8dcc0"
  return (
    <group position={WRECK_POSITION.toArray()} rotation={[0.42, WRECK_HEADING, 0.16]}>
      {/* fuselage */}
      <mesh castShadow position={[0, 0, 0]}>
        <boxGeometry args={[0.9, 0.85, 4.4]} />
        <Flat color={wood} outline />
      </mesh>
      {/* cockpit rim */}
      <mesh position={[0, 0.46, -0.3]}>
        <boxGeometry args={[0.7, 0.1, 1]} />
        <Flat color={dark} />
      </mesh>
      {/* one good wing, one snapped and hanging */}
      <mesh castShadow position={[2.3, 0.2, -0.4]} rotation={[0, 0, 0.05]}>
        <boxGeometry args={[3.8, 0.12, 1.3]} />
        <Flat color={canvas} outline />
      </mesh>
      <mesh castShadow position={[-1.4, -0.05, -0.4]} rotation={[0.2, 0.15, -0.5]}>
        <boxGeometry args={[2, 0.12, 1.3]} />
        <Flat color={canvas} outline />
      </mesh>
      {/* tail: fin and stabiliser, sticking up out of the clouds */}
      <mesh castShadow position={[0, 0.8, 2]}>
        <boxGeometry args={[0.1, 1.2, 0.8]} />
        <Flat color={canvas} outline />
      </mesh>
      <mesh castShadow position={[0, 0.35, 2.05]}>
        <boxGeometry args={[1.8, 0.1, 0.6]} />
        <Flat color={canvas} outline />
      </mesh>
      {/* a bent propeller on the nose */}
      <group position={[0, 0, -2.3]} rotation={[0, 0, 0.7]}>
        <mesh>
          <boxGeometry args={[1.9, 0.18, 0.08]} />
          <Flat color={dark} outline />
        </mesh>
        <mesh rotation={[0.3, 0, Math.PI / 2]}>
          <boxGeometry args={[1.5, 0.18, 0.08]} />
          <Flat color={dark} outline />
        </mesh>
      </group>
      {/* a faded pennant on the tail */}
      <mesh position={[0, 1.35, 2.4]}>
        <boxGeometry args={[0.04, 0.3, 0.6]} />
        <Flat color="#f0a6c8" />
      </mesh>
    </group>
  )
}
