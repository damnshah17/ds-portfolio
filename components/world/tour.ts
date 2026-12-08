"use client"

import { useSyncExternalStore } from "react"

import type { IslandId } from "@/components/world/islands"

/**
 * The guided tour: the bird flies itself to every island and walks each stop, holding
 * on each card long enough to read. Hands-free; Esc (or Stop) ends it.
 */

export const TOUR_ORDER: IslandId[] = ["hub", "work", "journey", "sidequests", "postoffice"]
/** How long each stop's card stays up before moving on. */
export const TOUR_STOP_MS = 4500

export type TourState = { active: boolean; leg: number; finished: boolean }

let state: TourState = { active: false, leg: 0, finished: false }
const listeners = new Set<() => void>()
const set = (next: TourState) => {
  state = next
  listeners.forEach((listener) => listener())
}

export const tour = {
  getState: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  start: () => set({ active: true, leg: 0, finished: false }),
  next: () => {
    const leg = state.leg + 1
    set(leg < TOUR_ORDER.length ? { ...state, leg } : { active: false, leg: 0, finished: true })
  },
  stop: () => set({ active: false, leg: 0, finished: false }),
  dismiss: () => set({ ...state, finished: false }),
  active: () => state.active,
}

export function useTour<T>(selector: (state: TourState) => T): T {
  return useSyncExternalStore(tour.subscribe, () => selector(state), () => selector({ active: false, leg: 0, finished: false }))
}
