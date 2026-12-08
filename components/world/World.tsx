"use client"

import { useEffect } from "react"
import { Canvas } from "@react-three/fiber"

import { hashToIsland } from "@/components/world/islands"
import { input, resetInput, useWorld, world, type Trick } from "@/components/world/store"
import { useReducedMotion } from "@/components/world/useReducedMotion"
import { Scene } from "@/components/world/scene/Scene"
import { Hud } from "@/components/world/Hud"
import { WhiteOut } from "@/components/world/WhiteOut"
import { RacePicker } from "@/components/world/RacePicker"
import { IntroOverlay } from "@/components/world/IntroOverlay"
import { IslandPanel } from "@/components/world/IslandPanel"
import { ExploreOverlay } from "@/components/world/ExploreOverlay"
import { RaceOverlay } from "@/components/world/RaceOverlay"
import { race, useRace } from "@/components/world/race"
import { sound } from "@/components/world/audio"
import { useQuality } from "@/components/world/quality"
import { tour } from "@/components/world/tour"
import { TourDirector } from "@/components/world/TourDirector"
import { PhotoOverlay } from "@/components/world/PhotoOverlay"

const keyMap: Record<string, keyof typeof input.keys> = {
  KeyW: "forward", ArrowUp: "forward",
  KeyS: "back", ArrowDown: "back",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  Space: "up",
  ShiftLeft: "down", ShiftRight: "down",
}

/** Double-tapping these keys performs a trick. */
const doubleTapTricks: Record<string, Trick> = {
  Space: "backflip",
  KeyA: "roll-left", ArrowLeft: "roll-left",
  KeyD: "roll-right", ArrowRight: "roll-right",
}
const singleKeyTricks: Record<string, Trick> = { KeyQ: "backflip", KeyE: "spin" }
const DOUBLE_TAP_MS = 280

function isEditable(target: EventTarget | null) {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
}

function isActivatable(target: EventTarget | null) {
  return target instanceof HTMLElement && target.closest("button, a, summary") !== null
}

function useFlightKeys() {
  useEffect(() => {
    let lastTap = { code: "", time: 0 }
    function onKeyDown(event: KeyboardEvent) {
      const state = world.getState()
      if (state.phase !== "flying" || state.panel || isEditable(event.target) || event.metaKey || event.ctrlKey || event.altKey) return
      // a drawer or other dialog is open: it owns the keyboard (Esc closes it, not explore)
      if (document.querySelector("dialog[open]")) return

      if (state.photo) {
        if (event.code === "Escape" || event.code === "KeyP") { event.preventDefault(); world.setPhoto(false) }
        return
      }
      if (event.code === "KeyP" && !event.repeat && !state.explore && !race.active() && !tour.active()) {
        event.preventDefault()
        world.setPhoto(true)
        return
      }

      if (tour.active()) {
        // the tour flies itself: Esc stops it; arrows still page through a card's stops
        if (event.code === "Escape") { event.preventDefault(); tour.stop(); return }
        if (!state.explore && keyMap[event.code]) { event.preventDefault(); return }
      }

      if (race.active()) {
        if (event.code === "Escape") { event.preventDefault(); race.quit(); return }
        if (event.key === "Enter") return
      } else if (state.explore) {
        if (event.code === "ArrowRight" || event.code === "KeyD") { event.preventDefault(); world.exploreStep(1) }
        else if (event.code === "ArrowLeft" || event.code === "KeyA") { event.preventDefault(); world.exploreStep(-1) }
        else if (event.code === "Escape") { event.preventDefault(); world.leaveExplore() }
        return
      }

      if (!event.repeat) {
        const single = singleKeyTricks[event.code]
        if (single) { input.trick = single; return }
        const double = doubleTapTricks[event.code]
        if (double) {
          const now = performance.now()
          if (lastTap.code === event.code && now - lastTap.time < DOUBLE_TAP_MS) {
            input.trick = double
            lastTap = { code: "", time: 0 }
          } else {
            lastTap = { code: event.code, time: now }
          }
        }
      }

      const key = keyMap[event.code]
      if (key) {
        event.preventDefault() // no page scroll, and Space shouldn't re-press a focused HUD button
        input.keys[key] = true
        return
      }
      if (event.key === "Enter" && !isActivatable(event.target)) {
        // the thing the bird is standing at, otherwise the island it's over
        if (state.focus) { event.preventDefault(); world.explore(state.focus.island, state.focus.index) }
        else if (state.nearby) { event.preventDefault(); world.visit(state.nearby) }
      }
    }
    function onKeyUp(event: KeyboardEvent) {
      const key = keyMap[event.code]
      if (key) input.keys[key] = false
    }
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener("keyup", onKeyUp)
    window.addEventListener("blur", resetInput)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      window.removeEventListener("blur", resetInput)
    }
  }, [])
}

/** Old sections link to each other with #anchors; route those to the right island. */
function useAnchorRouting() {
  useEffect(() => {
    function route() {
      const id = window.location.hash.slice(1)
      const island = hashToIsland[id]
      if (!island) return
      history.replaceState(history.state, "", window.location.pathname + window.location.search)
      if (world.getState().phase !== "flying") world.setPhase("flying")
      // leave whatever we were reading, then go: islands with stops are walked, others open as a panel
      world.closePanel()
      world.leaveExplore()
      world.visit(island)
      if (id === "contact" || id === "side-quest-suggestions") {
        requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }))
      }
    }
    window.addEventListener("hashchange", route)
    return () => window.removeEventListener("hashchange", route)
  }, [])
}

export function World() {
  const panelOpen = useWorld((state) => state.panel !== null)
  const phase = useWorld((state) => state.phase)
  const exploring = useWorld((state) => state.explore !== null)
  const racing = useRace((state) => state !== null)
  const photo = useWorld((state) => state.photo)
  const reducedMotion = useReducedMotion()
  // High: ambient occlusion, SMAA, full resolution. Low (phones, slow GPUs): keeps the frame rate.
  const high = useQuality() === "high"
  useFlightKeys()
  useAnchorRouting()

  useEffect(() => {
    world.reset()
    // Arriving through the classic site's portal skips the intro: straight into takeoff.
    // The flag is stripped from the URL a tick later, so a dev-mode effect re-run still sees it.
    const params = new URLSearchParams(window.location.search)
    let strip = 0
    if (params.get("via") === "portal") {
      world.setPhase("takeoff")
      strip = window.setTimeout(() => {
        params.delete("via")
        const query = params.toString()
        history.replaceState(history.state, "", window.location.pathname + (query ? `?${query}` : ""))
      }, 0)
    }
    // browsers only start audio from a gesture: wake it on the first click or key
    const wake = () => sound.wake()
    window.addEventListener("pointerdown", wake)
    window.addEventListener("keydown", wake)
    return () => {
      window.clearTimeout(strip)
      window.removeEventListener("pointerdown", wake)
      window.removeEventListener("keydown", wake)
      race.quit()
      tour.stop()
      world.reset()
    }
  }, [])

  return (
    <div className="world-root fixed inset-0 overflow-hidden bg-sky">
      <div aria-hidden="true" className="absolute inset-0 touch-none">
        <Canvas
          shadows="percentage"
          dpr={[1, high ? 2 : 1.5]}
          frameloop={panelOpen ? "never" : "always"}
          camera={{ fov: 55, near: 0.1, far: 800, position: [0, 3, 12] }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
        >
          <Scene reducedMotion={reducedMotion} effects={high} />
        </Canvas>
        <WhiteOut />
      </div>
      {phase === "intro" && <IntroOverlay reducedMotion={reducedMotion} />}
      {phase === "flying" && !exploring && !racing && !photo && <Hud />}
      {phase === "flying" && !exploring && !racing && !photo && <RacePicker />}
      {photo && <PhotoOverlay />}
      {racing && <RaceOverlay />}
      {exploring && <ExploreOverlay />}
      <TourDirector />
      <IslandPanel />
    </div>
  )
}
