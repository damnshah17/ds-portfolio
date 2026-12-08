"use client"

import { useSyncExternalStore } from "react"
import { Vector3 } from "three"

import { islandById, type IslandId } from "@/components/world/islands"
import { layout } from "@/components/world/props"
import { WRECK_POSITION } from "@/components/world/cloudsea"

/**
 * The feather hunt: eight golden feathers tucked away round the world, each with a
 * riddle. Found ones are remembered; find them all and the bird turns golden.
 */

const KEY = "sky-feathers"

/** Just above the top of an island's tree. */
function treeTop(island: IslandId, index: number) {
  const { position: [ix, iy, iz], decorScale } = islandById[island]
  const [x, z, k] = layout[island].trees[index]
  return new Vector3(ix + x * decorScale, iy + 3.35 * k * decorScale + 1, iz + z * decorScale)
}

/** On top of an object on an island (local decor coordinates, local height). */
function onTop(island: IslandId, [x, z]: readonly [number, number], height: number) {
  const { position: [ix, iy, iz], decorScale } = islandById[island]
  return new Vector3(ix + x * decorScale, iy + height * decorScale + 1, iz + z * decorScale)
}

/** Tucked between the Hub's waterfall and the cliff behind it. */
function behindWaterfall() {
  const { position: [ix, iy, iz], radius } = islandById.hub
  const angle = -2.2
  const distance = radius * 0.95
  return new Vector3(ix + Math.sin(angle) * distance, iy - 6, iz + Math.cos(angle) * distance)
}

export type FeatherSpot = {
  id: string
  /** The riddle shown in the hunt list. */
  hint: string
  /** Plain answer, shown once it's found. */
  where: string
  position: Vector3
}

export const featherSpots: FeatherSpot[] = [
  { id: "hub-tree", hint: "Where the first tree tickles the sky", where: "on a Hub tree top", position: treeTop("hub", 0) },
  { id: "work-tree", hint: "A tree keeps watch over the monuments", where: "on the Work island's tree", position: treeTop("work", 0) },
  { id: "flagpole", hint: "Higher than the flag", where: "on top of the Journey flagpole", position: onTop("journey", layout.journey.flag, 7.6) },
  { id: "torii", hint: "Where the bell rings, look up", where: "on the torii gate", position: onTop("sidequests", layout.sidequests.torii, 3.72) },
  { id: "mailbox", hint: "The penguin's favourite spot", where: "on the mailbox", position: onTop("postoffice", layout.postoffice.mailbox, 2.9) },
  { id: "waterfall", hint: "Where the water falls, behind the curtain", where: "behind the Hub waterfall", position: behindWaterfall() },
  { id: "sky-high", hint: "So high above the Hub the islands look small", where: "high above the Hub", position: new Vector3(0, 62, 0) },
  { id: "cloud-sea", hint: "Lost in the sea of clouds, beside something old", where: "by the wreck in the clouds", position: WRECK_POSITION.clone().add(new Vector3(0, 2.2, 0)) },
]

export const FEATHER_COUNT = featherSpots.length
const knownIds = new Set(featherSpots.map((spot) => spot.id))

const listeners = new Set<() => void>()
let found: string[] | null = null
const empty: string[] = []

function read(): string[] {
  if (found) return found
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "[]")
    // ids from older versions of the hunt (spots that moved) don't count
    found = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string" && knownIds.has(id)) : []
  } catch {
    found = []
  }
  return found
}

export const feathers = {
  found: read,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  collect: (id: string) => {
    const list = read()
    if (list.includes(id)) return
    found = [...list, id]
    try { window.localStorage.setItem(KEY, JSON.stringify(found)) } catch { /* still counts this visit */ }
    listeners.forEach((listener) => listener())
  },
}

export function useFeathers(): string[] {
  return useSyncExternalStore(feathers.subscribe, read, () => empty)
}

/* ---------- the reward: a golden bird, switchable once earned ---------- */

const GOLDEN_KEY = "sky-golden-bird"
let goldenOn: boolean | null = null
const goldenListeners = new Set<() => void>()

function readGolden(): boolean {
  if (goldenOn !== null) return goldenOn
  try { goldenOn = window.localStorage.getItem(GOLDEN_KEY) !== "off" } catch { goldenOn = true }
  return goldenOn
}

export const goldenBird = {
  /** True when every feather is found and the visitor hasn't switched the gold off. */
  active: () => read().length >= FEATHER_COUNT && readGolden(),
  set: (on: boolean) => {
    goldenOn = on
    try { window.localStorage.setItem(GOLDEN_KEY, on ? "on" : "off") } catch { /* this visit only */ }
    goldenListeners.forEach((listener) => listener())
  },
  subscribe: (listener: () => void) => {
    goldenListeners.add(listener)
    const unsubscribe = feathers.subscribe(listener)
    return () => { goldenListeners.delete(listener); unsubscribe() }
  },
}

/** Whether the bird should be golden right now. */
export function useGoldenBird(): boolean {
  return useSyncExternalStore(goldenBird.subscribe, goldenBird.active, () => false)
}

/** The visitor's switch (only meaningful once unlocked). */
export function useGoldenSwitch(): boolean {
  return useSyncExternalStore(goldenBird.subscribe, readGolden, () => true)
}
