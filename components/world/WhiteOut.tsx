"use client"

import { useEffect, useRef } from "react"

import { whiteout } from "@/components/world/fx"

/** The soft white-out inside the cloud sea; follows the camera's depth without React renders. */
export function WhiteOut() {
  const veil = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let frame = 0
    let shown = -1
    const loop = () => {
      const amount = Math.round(whiteout.amount * 0.9 * 100) / 100
      if (amount !== shown && veil.current) {
        shown = amount
        veil.current.style.opacity = String(amount)
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])
  return <div ref={veil} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_center,#ffffff_30%,#eef3f8)] opacity-0" />
}
