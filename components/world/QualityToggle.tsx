"use client"

import { quality, useQuality } from "@/components/world/quality"

/** Low / High render quality; High adds ambient occlusion and sharper shadows. */
export function QualityToggle() {
  const current = useQuality()
  const next = current === "high" ? "low" : "high"
  return (
    <button
      type="button"
      aria-label={`Graphics quality: ${current}. Switch to ${next}`}
      title={`Graphics: ${current === "high" ? "High" : "Low"} (click for ${next === "high" ? "High" : "Low"})`}
      onClick={() => quality.set(next)}
      className="world-glass pointer-events-auto hidden h-10 min-w-10 shrink-0 place-items-center rounded-full px-2.5 text-xs sm:grid font-bold uppercase tracking-wide hover:bg-cream hover:text-deep"
    >
      {current === "high" ? "HQ" : "LQ"}
    </button>
  )
}
