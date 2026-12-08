"use client"

import { Canvas } from "@react-three/fiber"

import { Scene } from "@/components/world/scene/Scene"

/** Small live window into the world: the bird waiting on its stump. */
export function SkyPreview({ active }: { active: boolean }) {
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 1.5]}
      frameloop={active ? "always" : "never"}
      camera={{ fov: 42, near: 0.1, far: 800, position: [0, 3, 14] }}
      gl={{ antialias: true }}
      style={{ pointerEvents: "none" }}
    >
      <Scene mode="preview" />
    </Canvas>
  )
}
