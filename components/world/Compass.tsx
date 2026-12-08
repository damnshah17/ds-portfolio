"use client"

import { useEffect, useRef } from "react"

import { islands } from "@/components/world/islands"
import { flightInfo } from "@/components/world/fx"
import { birdPosition } from "@/components/world/scene/Flight"

/** Half the compass's field, in radians: islands further round than this pin to the edges. */
const SPAN = 1.9

/**
 * A strip across the top of the screen showing which way each island is,
 * so you can always find your way back. Updated every frame without React renders.
 */
export function Compass() {
  const marks = useRef<(HTMLLIElement | null)[]>([])
  const strip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let frame = 0
    const loop = () => {
      // read every size before writing anything, so the loop never forces a layout
      const stripWidth = strip.current?.clientWidth ?? 0
      const widths = marks.current.map((mark) => mark?.offsetWidth ?? 0)
      const placed = islands.map((island, i) => {
        const dx = island.position[0] - birdPosition.x
        const dz = island.position[2] - birdPosition.z
        // headings point along (-sin, -cos); turn the island's direction into the same angle
        const bearing = Math.atan2(-dx, -dz)
        const relative = Math.atan2(Math.sin(flightInfo.heading - bearing), Math.cos(flightInfo.heading - bearing))
        const clamped = Math.max(-SPAN, Math.min(SPAN, relative))
        const percent = 50 + (clamped / SPAN) * 40
        return { i, relative, percent, x: (percent / 100) * stripWidth, behind: Math.abs(relative) > SPAN, distance: Math.hypot(dx, dz) }
      })
      // the islands you're facing win; behind you, only one mark per edge survives
      const order = [...placed].sort((a, b) => Number(a.behind) - Number(b.behind) || Math.abs(a.relative) - Math.abs(b.relative))
      const shown: typeof placed = []
      for (const mark of order) {
        const clash = shown.some((other) => Math.abs(other.x - mark.x) < (widths[other.i] + widths[mark.i]) / 2 + 6)
        if (!clash) shown.push(mark)
        const element = marks.current[mark.i]
        if (!element) continue
        element.style.left = `${mark.percent}%`
        element.style.visibility = clash ? "hidden" : "visible"
        element.style.opacity = mark.behind ? "0.55" : "1"
        element.dataset.side = mark.behind ? (mark.relative < 0 ? "left" : "right") : ""
        const label = element.querySelector<HTMLElement>("[data-distance]")
        // distances only on islands ahead, where they help you steer
        if (label) label.textContent = !mark.behind && mark.distance > 40 ? `${Math.round(mark.distance)}m` : ""
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div ref={strip} aria-hidden="true" className="world-glass pointer-events-none relative h-8 w-full min-w-0 max-w-md flex-1 overflow-hidden rounded-full">
      <span className="absolute left-1/2 top-1 h-6 w-px bg-cream/40" />
      <ul>
        {islands.map((island, i) => (
          <li
            key={island.id}
            ref={(element) => { marks.current[i] = element }}
            className="group absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 whitespace-nowrap text-[11px] font-semibold leading-none"
          >
            <span className="hidden group-data-[side=left]:inline">‹</span>
            <span className="h-2 w-2 rounded-full" style={{ background: island.accent }} />
            {island.name}
            <span data-distance className="font-normal text-cream/70" />
            <span className="hidden group-data-[side=right]:inline">›</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
