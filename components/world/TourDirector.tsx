"use client"

import { useEffect } from "react"
import { Route, X } from "lucide-react"

import { islandById } from "@/components/world/islands"
import { stopsFor } from "@/components/world/stops"
import { useWorld, world } from "@/components/world/store"
import { race } from "@/components/world/race"
import { tour, TOUR_ORDER, TOUR_STOP_MS, useTour } from "@/components/world/tour"

/** Start the guided tour from wherever you are (the intro card, the HUD). */
export function startTour() {
  race.quit()
  world.closePanel()
  if (world.getState().phase === "intro") world.setPhase("takeoff")
  tour.start()
}

/**
 * Runs the tour: autopilots to each island in turn, lets the landing open its stops,
 * holds each card for a read, then moves on. Renders the banner while it's running.
 */
export function TourDirector() {
  const active = useTour((state) => state.active)
  const finished = useTour((state) => state.finished)
  const leg = useTour((state) => state.leg)
  const phase = useWorld((state) => state.phase)
  const explore = useWorld((state) => state.explore)
  const island = TOUR_ORDER[leg]

  // head for this leg's island (landing there opens its first stop)
  useEffect(() => {
    if (!active || phase !== "flying") return
    const current = world.getState().explore
    if (current?.island === island) return
    if (current) world.leaveExplore()
    world.setAutopilot(island)
  }, [active, phase, island])

  // hold each stop long enough to read, then the next one, then the next island
  useEffect(() => {
    if (!active || !explore || explore.island !== island) return
    const id = window.setTimeout(() => {
      if (explore.index < stopsFor(island).length - 1) world.exploreStep(1)
      else tour.next()
    }, TOUR_STOP_MS)
    return () => window.clearTimeout(id)
  }, [active, explore, island])

  if (finished) {
    return (
      <div role="status" className="pointer-events-none absolute inset-x-0 top-20 z-30 flex justify-center px-4 sm:top-6">
        <p className="world-glass world-fade-in pointer-events-auto flex items-center gap-3 rounded-full py-2 pl-4 pr-2 text-sm">
          That&apos;s the tour! Fly around on your own, or try the race.
          <button type="button" onClick={() => tour.dismiss()} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full hover:bg-cream/15">
            <X size={15} aria-hidden="true" />
          </button>
        </p>
      </div>
    )
  }
  if (!active) return null
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute inset-x-0 top-20 z-30 flex justify-center px-4 sm:top-6">
      <p className="world-glass pointer-events-auto flex items-center gap-3 rounded-full py-2 pl-4 pr-2 text-sm">
        <Route size={15} aria-hidden="true" className="text-lime" />
        <span>
          Guided tour · <strong>{islandById[island].name}</strong> <span className="text-cream/70">({leg + 1}/{TOUR_ORDER.length})</span>
        </span>
        <button type="button" onClick={() => tour.stop()} className="inline-flex items-center gap-1 rounded-full border border-cream/25 px-3 py-1 text-xs font-semibold hover:bg-cream/15">
          Stop <span className="hidden pointer-fine:inline">(Esc)</span>
        </button>
      </p>
    </div>
  )
}

/** HUD / intro button. */
export function TourButton({ className }: { className: string }) {
  const active = useTour((state) => state.active)
  if (active) return null
  return (
    <button type="button" onClick={startTour} className={className}>
      <Route size={16} aria-hidden="true" /> Take the tour
    </button>
  )
}
