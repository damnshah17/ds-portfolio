"use client"

import { useSyncExternalStore } from "react"

import type { IslandId } from "@/components/world/islands"
import { stopsFor } from "@/components/world/stops"
import { race, type CourseId } from "@/components/world/race"

export type Phase = "intro" | "takeoff" | "flying"

/** Low-frequency state shared between the R3F canvas and the HTML HUD. */
export type WorldState = {
  phase: Phase
  nearby: IslandId | null
  panel: { island: IslandId; projectId?: string } | null
  autopilot: IslandId | null
  /** Walking an island's stops with the camera framing one at a time. */
  explore: { island: IslandId; index: number } | null
  /** The object the bird is standing at or on, if it's one you can explore. */
  focus: { island: IslandId; index: number; label: string } | null
  /** A short message from the world ("an updraft lifts you back up"). */
  notice: string | null
  /** Photo mode: the HUD hides and the camera orbits freely round the bird. */
  photo: boolean
  /** The race course picker is open. */
  racePicker: boolean
}

const initialState: WorldState = { phase: "intro", nearby: null, panel: null, autopilot: null, explore: null, focus: null, notice: null, photo: false, racePicker: false }

let state = initialState
const listeners = new Set<() => void>()

function setState(patch: Partial<WorldState>) {
  const next = { ...state, ...patch }
  // nothing actually changed: skip the re-render (every field, so new ones can't be missed)
  if ((Object.keys(next) as (keyof WorldState)[]).every((key) => next[key] === state[key])) return
  state = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const world = {
  getState: () => state,
  subscribe,
  reset: () => {
    state = initialState
    resetInput()
    listeners.forEach((listener) => listener())
  },
  setPhase: (phase: Phase) => setState({ phase }),
  setNearby: (nearby: IslandId | null) => setState({ nearby }),
  setAutopilot: (autopilot: IslandId | null) => setState({ autopilot }),
  openPanel: (island: IslandId, projectId?: string) => {
    if (race.active()) return // finish (or quit) the race first
    resetInput()
    setState({ panel: { island, projectId }, autopilot: null })
  },
  closePanel: () => setState({ panel: null }),
  explore: (island: IslandId, index = 0) => {
    if (race.active()) return
    resetInput()
    const count = stopsFor(island).length
    if (!count) return
    setState({ explore: { island, index: ((index % count) + count) % count }, autopilot: null, focus: null, phase: "flying" })
  },
  exploreStep: (delta: number) => {
    const current = state.explore
    if (!current) return
    const count = stopsFor(current.island).length
    setState({ explore: { island: current.island, index: (current.index + delta + count) % count } })
  },
  leaveExplore: () => setState({ explore: null }),
  setFocus: (focus: WorldState["focus"]) => {
    const current = state.focus
    if (current === focus || (current && focus && current.island === focus.island && current.index === focus.index)) return
    setState({ focus })
  },
  setNotice: (notice: string | null) => setState({ notice }),
  setPhoto: (photo: boolean) => {
    resetInput()
    setState({ photo, autopilot: null })
  },
  /** Line up at the start gate for the Sky Race. */
  startRace: (course?: CourseId, reverse?: boolean) => {
    setState({ explore: null, panel: null, autopilot: null, focus: null, phase: "flying", racePicker: false })
    race.start(course, reverse)
  },
  /** Open (or close) the course picker: the HUD's Race button and the start gate open it. */
  pickRace: (open = true) => setState({ racePicker: open }),
  /** Land on an island: walk its stops if it has any, otherwise open its reading panel. */
  visit: (island: IslandId) => {
    if (stopsFor(island).length) world.explore(island)
    else world.openPanel(island)
  },
}

export function useWorld<T>(selector: (state: WorldState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(initialState),
  )
}

/**
 * High-frequency flight input. Mutated directly by keyboard / joystick handlers
 * and read every frame inside useFrame, so it never triggers React renders.
 */
export const input = {
  keys: { forward: false, back: false, left: false, right: false, up: false, down: false },
  joystick: { x: 0, y: 0 },
  joystickVertical: 0,
  /** One-shot trick request, consumed by the flight controller. */
  trick: null as Trick | null,
}

export type Trick = "backflip" | "roll-left" | "roll-right" | "spin" | "loop"

export function resetInput() {
  for (const key of Object.keys(input.keys) as (keyof typeof input.keys)[]) input.keys[key] = false
  input.joystick.x = 0
  input.joystick.y = 0
  input.joystickVertical = 0
  input.trick = null
}

const clamp = (value: number) => Math.max(-1, Math.min(1, value))

export function readInput() {
  const { keys, joystick } = input
  return {
    forward: clamp(Number(keys.forward) - Number(keys.back) - joystick.y),
    turn: clamp(Number(keys.left) - Number(keys.right) - joystick.x),
    vertical: clamp(Number(keys.up) - Number(keys.down) + input.joystickVertical),
  }
}
