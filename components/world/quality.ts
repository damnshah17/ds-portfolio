"use client"

import { useSyncExternalStore } from "react"

/**
 * Render quality for /sky. "high" adds ambient occlusion, SMAA, a sharper shadow map
 * and full device resolution; "low" keeps phones and integrated GPUs smooth.
 * High by default (Low on phones), switchable in the settings menu, remembered after that.
 */
export type Quality = "low" | "high"

const KEY = "sky-quality"
const listeners = new Set<() => void>()
let current: Quality | null = null
/** Set when the visitor picked a preset themselves; auto-downgrade leaves it alone. */
let chosen = false

/** High everywhere except phones; the frame-rate watch steps down if a machine can't keep up. */
function detect(): Quality {
  const touchOnly = window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(any-pointer: fine)").matches
  const narrow = window.matchMedia("(max-width: 767px)").matches
  return touchOnly && narrow ? "low" : "high"
}

function read(): Quality {
  if (current) return current
  try {
    const saved = window.localStorage.getItem(KEY)
    if (saved === "low" || saved === "high") {
      chosen = true
      current = saved
      return saved
    }
  } catch { /* storage blocked: fall back to detection */ }
  current = detect()
  return current
}

export const quality = {
  get: read,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  /** The visitor's own choice: saved and never overridden. */
  set: (next: Quality) => {
    chosen = true
    current = next
    try { window.localStorage.setItem(KEY, next) } catch { /* not saved, still applied */ }
    listeners.forEach((listener) => listener())
  },
  /** Frame rate is struggling: step down, unless the visitor chose "high" on purpose. */
  downgrade: () => {
    if (chosen || read() === "low") return
    current = "low"
    listeners.forEach((listener) => listener())
  },
}

export function useQuality(): Quality {
  return useSyncExternalStore(quality.subscribe, read, () => "low")
}
