"use client"

import { useEffect, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { OrbitControls } from "@react-three/drei"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"

import { birdPosition } from "@/components/world/scene/Flight"

/** Set by the photo overlay; the next rendered frame is read back as a PNG and handed over. */
export const shutter = { request: null as ((dataUrl: string) => void) | null }

/**
 * Photo mode in the scene: orbit freely round the bird (drag, scroll to zoom), and
 * take the picture right after a frame is drawn, effects and all.
 */
export function PhotoMode({ manualRender }: { manualRender: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null)
  const gl = useThree((state) => state.gl)

  useEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    orbit.target.copy(birdPosition)
    orbit.update()
  }, [])

  // runs after the effect composer (priority 1); without one, this frame draws the scene itself
  useFrame(({ scene, camera }) => {
    if (manualRender) gl.render(scene, camera)
    const take = shutter.request
    if (!take) return
    shutter.request = null
    take(gl.domElement.toDataURL("image/png"))
  }, 2)

  return <OrbitControls ref={controls} makeDefault enableDamping minDistance={2.5} maxDistance={28} />
}
