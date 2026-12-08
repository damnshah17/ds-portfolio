"use client"

import { useSyncExternalStore } from "react"

/** Sunset mode for /sky: a warm, low sky with the lanterns and crystals glowing. Remembered. */
const KEY = "sky-sunset"
const listeners = new Set<() => void>()
let on: boolean | null = null

function read(): boolean {
  if (on !== null) return on
  try { on = window.localStorage.getItem(KEY) === "on" } catch { on = false }
  return on
}

export const sunset = {
  get: read,
  set: (next: boolean) => {
    on = next
    try { window.localStorage.setItem(KEY, next ? "on" : "off") } catch { /* this visit only */ }
    listeners.forEach((listener) => listener())
  },
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}

export function useSunset(): boolean {
  return useSyncExternalStore(sunset.subscribe, read, () => false)
}
