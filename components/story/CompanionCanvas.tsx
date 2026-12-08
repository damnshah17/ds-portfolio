"use client"

import { useEffect, useRef, useState } from "react"
import { Canvas, useFrame } from "@react-three/fiber"
import type { Group } from "three"

import { Bird, type BirdMotion } from "@/components/world/scene/Bird"

/**
 * The classic site's companion: the same 3D bird as the sky world, rendered in a
 * small transparent canvas that flies around the page on its own.
 *
 * It perches on `[data-perch]` spots that are on screen (section labels, card
 * tops, the sky portal, the penguin), sits for a while, glances around, then
 * picks somewhere else. When scrolling takes its perch away it finds a new one.
 * Movement is steering-based (seek + arrive + a little wander), not a fixed path.
 */

type PerchKind = "edge" | "inline" | "box"
type Perch = { el: HTMLElement; kind: PerchKind; fx: number }
type Mode = "flying" | "perched" | "hovering" | "diving"

const MAX_SPEED = 640
const ARRIVE_RADIUS = 170
const TOP_MARGIN = 96 // keep clear of the floating nav
const BOTTOM_MARGIN = 30

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const damp = (from: number, to: number, k: number, dt: number) => from + (to - from) * (1 - Math.exp(-k * dt))

/** Body yaws: facing right / left, turned toward the viewer by `toward`. */
const yawFor = (side: 1 | -1, toward: number) => (side > 0 ? -Math.PI / 2 - toward : Math.PI / 2 + toward)

function anchor(perch: Perch) {
  const rect = perch.el.getBoundingClientRect()
  if (perch.kind === "inline") return { x: rect.left + 20, y: rect.bottom - 2 }
  if (perch.kind === "box") return { x: rect.left + rect.width / 2, y: rect.bottom - 4 }
  return { x: rect.left + rect.width * perch.fx, y: rect.top + 1 }
}

function usable(el: HTMLElement) {
  if (el.getClientRects().length === 0 || el.closest("[inert], .world-panel, dialog:not([open])")) return false
  const rect = el.getBoundingClientRect()
  const y = el.dataset.perch === "edge" ? rect.top : rect.bottom
  return y > TOP_MARGIN && y < innerHeight - BOTTOM_MARGIN && rect.right > 40 && rect.left < innerWidth - 40
}

/** Where to draw the bird's DOM pieces this frame (viewport px). */
type Placement = { x: number; y: number; hop: number; perched: boolean; footPx: number }

type RigProps = {
  place: (placement: Placement) => void
  hovered: React.RefObject<boolean>
  canvasSize: number
  onReady: () => void
}

function Rig({ place, hovered, canvasSize, onReady }: RigProps) {
  const group = useRef<Group>(null)
  const motion = useRef<BirdMotion>({ effort: 0.8, perched: false })
  const ready = useRef(false)
  const pointer = useRef({ x: -999, y: -999 })
  const greetAt = useRef(-10)
  const pendingGreet = useRef(false)
  const sim = useRef({
    x: innerWidth + 120,
    y: innerHeight * 0.22,
    vx: -420,
    vy: 60,
    mode: "flying" as Mode,
    perch: null as Perch | null,
    perchUntil: 0,
    side: -1 as 1 | -1,
    yaw: Math.PI / 2,
    pitch: 0,
    roll: 0,
    scale: 1,
    hop: -10,
    dive: null as { x: number; y: number } | null,
    perches: [] as HTMLElement[],
    perchesAt: -10,
  })

  useEffect(() => {
    const onMove = (event: PointerEvent) => { pointer.current = { x: event.clientX, y: event.clientY } }
    const onGreet = () => { pendingGreet.current = true }
    const onDive = (event: Event) => {
      const detail = (event as CustomEvent<{ x: number; y: number }>).detail
      sim.current.dive = detail
      sim.current.mode = "diving"
    }
    addEventListener("pointermove", onMove, { passive: true })
    addEventListener("companion:dive", onDive)
    addEventListener("companion:greet", onGreet)
    return () => {
      removeEventListener("pointermove", onMove)
      removeEventListener("companion:dive", onDive)
      removeEventListener("companion:greet", onGreet)
    }
  }, [])

  // world units visible at the bird's depth (camera z=10, fov 28)
  const pxPerUnit = canvasSize / (2 * 10 * Math.tan((28 / 2) * (Math.PI / 180)))
  const birdScale = canvasSize < 150 ? 0.72 : 0.88
  const footPx = 1.05 * birdScale * pxPerUnit

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const now = clock.elapsedTime
    const s = sim.current
    if (pendingGreet.current) {
      pendingGreet.current = false
      s.hop = now
      greetAt.current = now
      s.perchUntil = Math.max(s.perchUntil, now + 6) // stay and chat a moment
      motion.current.wiggleAt = now
    }

    if (now - s.perchesAt > 0.5) {
      s.perches = Array.from(document.querySelectorAll<HTMLElement>("[data-perch]"))
      s.perchesAt = now
    }

    const choose = (exclude: HTMLElement | null): Perch | null => {
      const options = s.perches.filter((el) => el !== exclude && usable(el))
      if (!options.length) return null
      // prefer spots near the reading line, with some personality
      const line = innerHeight * 0.45
      const ranked = options
        .map((el) => {
          const rect = el.getBoundingClientRect()
          const home = el.dataset.perchHome !== undefined ? -200 : 0
          return { el, score: Math.abs(rect.top - line) + rand(0, 260) + home }
        })
        .sort((a, b) => a.score - b.score)
      const el = ranked[0].el
      return { el, kind: (el.dataset.perch as PerchKind) ?? "edge", fx: rand(0.18, 0.82) }
    }

    const takeOff = (next: Perch | null) => {
      s.perch?.el.removeAttribute("data-bird-on")
      s.perch = next
      s.mode = next ? "flying" : "hovering"
      s.vy = -180 // a little jump to get going
    }

    // ---------- decide ----------
    if (s.mode === "perched") {
      if (!s.perch || !usable(s.perch.el)) takeOff(choose(s.perch?.el ?? null))
      else if (now > s.perchUntil && !hovered.current) {
        if (Math.random() < 0.7) takeOff(choose(s.perch.el))
        else s.perchUntil = now + rand(4, 8)
      }
    } else if (s.mode === "flying") {
      if (!s.perch || !usable(s.perch.el)) s.perch = choose(null)
      if (!s.perch) s.mode = "hovering"
    } else if (s.mode === "hovering") {
      if (Math.floor(now * 2) !== Math.floor((now - dt) * 2)) {
        const next = choose(null)
        if (next) takeOff(next)
      }
    }

    // ---------- target ----------
    let tx = s.x
    let ty = s.y
    if (s.mode === "diving" && s.dive) {
      tx = s.dive.x
      ty = s.dive.y
    } else if (s.perch && (s.mode === "flying" || s.mode === "perched")) {
      const a = anchor(s.perch)
      tx = a.x
      ty = a.y - footPx
    } else {
      // hover beside the content, drifting a little
      const wide = innerWidth >= 1100
      tx = (wide ? innerWidth - 110 : innerWidth - 70) + Math.sin(now * 0.6) * 18
      ty = (wide ? innerHeight * 0.32 : 150) + Math.sin(now * 1.05) * 22
    }

    // ---------- move ----------
    if (s.mode === "perched") {
      s.x = tx
      s.y = ty
      s.vx = s.vy = 0
    } else {
      const dx = tx - s.x
      const dy = ty - s.y
      const dist = Math.hypot(dx, dy) || 1
      // flare to land: wings forward and legs reaching for the last stretch before a perch
      motion.current.flare = s.mode === "flying" && s.perch && dist < 110 ? 1 - dist / 110 : 0
      const top = s.mode === "diving" ? MAX_SPEED * 1.5 : MAX_SPEED
      const speed = dist < ARRIVE_RADIUS ? top * (dist / ARRIVE_RADIUS) : top
      let wantX = (dx / dist) * speed
      let wantY = (dy / dist) * speed
      if (dist > 140 && s.mode === "flying") {
        // wander: sway sideways along the way so flights are never dead straight
        const sway = Math.sin(now * 1.7 + s.side) * 0.35 * speed
        wantX += (-dy / dist) * sway
        wantY += (dx / dist) * sway
      }
      const steer = s.mode === "diving" ? 9 : 4.5
      s.vx += (wantX - s.vx) * Math.min(1, steer * dt)
      s.vy += (wantY - s.vy) * Math.min(1, steer * dt)
      s.x += s.vx * dt
      s.y += s.vy * dt

      if (s.mode === "flying" && dist < 4 && Math.hypot(s.vx, s.vy) < 90) {
        s.mode = "perched"
        s.perchUntil = now + rand(6, 14)
        s.perch?.el.setAttribute("data-bird-on", "")
      }
    }

    // ---------- pose ----------
    const speed = Math.hypot(s.vx, s.vy)
    if (Math.abs(s.vx) > 50) s.side = s.vx > 0 ? 1 : -1
    let yaw: number
    let pitch = 0
    let roll = 0
    const look = 0
    const greeting = now - greetAt.current < 3

    if (s.mode === "perched") {
      // face whichever side the visitor's cursor is on
      const p = pointer.current
      if (p.x > -900 && Math.abs(p.x - s.x) > 50) s.side = p.x > s.x ? 1 : -1
      yaw = hovered.current || greeting ? Math.PI : yawFor(s.side, 0.85)
    } else if (s.mode === "hovering") {
      yaw = yawFor(s.side, 0.7)
      pitch = 0.1
    } else {
      yaw = yawFor(s.side, 0.25)
      pitch = Math.max(-0.55, Math.min(0.55, (-s.vy / MAX_SPEED) * 0.7))
      roll = Math.max(-0.5, Math.min(0.5, s.side * (s.vy / MAX_SPEED) * 0.35))
    }

    s.yaw += wrap(yaw - s.yaw) * (1 - Math.exp(-7 * dt))
    s.pitch = damp(s.pitch, pitch, 6, dt)
    s.roll = damp(s.roll, roll, 6, dt)
    s.scale = damp(s.scale, s.mode === "diving" ? 0.08 : 1, s.mode === "diving" ? 3.5 : 6, dt)

    motion.current.perched = s.mode === "perched"
    motion.current.effort = s.mode === "hovering" ? 0.55 : Math.min(1, speed / MAX_SPEED + (s.vy < -100 ? 0.3 : 0))
    motion.current.glide = s.mode === "flying" && s.vy > 140 && speed > 260
    if (s.mode === "perched") motion.current.flare = 0
    motion.current.look = look

    if (group.current) {
      group.current.rotation.set(s.pitch, s.yaw, s.roll, "YXZ")
      group.current.scale.setScalar(birdScale * s.scale)
    }

    // ---------- place the DOM pieces ----------
    const hopAge = now - s.hop
    const hop = hopAge < 0.45 ? Math.sin((hopAge / 0.45) * Math.PI) * 16 : 0
    place({ x: s.x, y: s.y, hop, perched: s.mode === "perched", footPx })

    if (!ready.current) { ready.current = true; onReady() }
  })

  return (
    <group ref={group}>
      <Bird motion={motion} />
    </group>
  )
}

const GREETING = "Hi! I'm learning to answer questions about Daaman. Chat is coming soon ✦"

export function CompanionCanvas() {
  const frame = useRef<HTMLDivElement>(null)
  const hit = useRef<HTMLButtonElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const hovered = useRef(false)
  const [message, setMessage] = useState<string | null>(null)
  const [canvasSize] = useState(() => (innerWidth < 640 ? 130 : 170))

  function place({ x, y, hop, perched, footPx }: Placement) {
    const half = canvasSize / 2
    if (frame.current) {
      frame.current.style.transform = `translate3d(${x - half}px, ${y - half - hop}px, 0)`
      frame.current.dataset.perched = String(perched)
      frame.current.style.setProperty("--foot", `${half + footPx}px`)
    }
    const hitSize = canvasSize * 0.5
    if (hit.current) {
      hit.current.style.transform = `translate3d(${x - hitSize / 2}px, ${y - hitSize / 2 - hop}px, 0)`
      hit.current.style.width = hit.current.style.height = `${hitSize}px`
    }
    if (bubble.current) bubble.current.style.transform = `translate3d(${x}px, ${y - footPx * 1.9 - hop}px, 0)`
  }

  useEffect(() => () => { delete document.documentElement.dataset.companion }, [])
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(null), 4500)
    return () => window.clearTimeout(timer)
  }, [message])

  return (
    <>
      <div ref={frame} aria-hidden="true" className="companion-3d" style={{ width: canvasSize, height: canvasSize }}>
        <span className="companion-shadow" />
        <Canvas
          dpr={[1, 2]}
          gl={{ alpha: true, antialias: true }}
          camera={{ fov: 28, position: [0, 0.6, 10], near: 0.1, far: 50 }}
          style={{ pointerEvents: "none" }}
        >
          <hemisphereLight args={["#f4fbff", "#3f7d55", 1.25]} />
          <directionalLight position={[-3, 5, 6]} intensity={2.2} color="#fff4e0" />
          <directionalLight position={[4, 1, -5]} intensity={0.9} color="#9ad7f5" />
          <Rig
            place={place}
            hovered={hovered}
            canvasSize={canvasSize}
            onReady={() => { document.documentElement.dataset.companion = "on" }}
          />
        </Canvas>
      </div>
      <button
        ref={hit}
        type="button"
        className="companion-hit"
        aria-label="Say hi to the bird"
        onPointerEnter={() => { hovered.current = true }}
        onPointerLeave={() => { hovered.current = false }}
        onFocus={() => { hovered.current = true }}
        onBlur={() => { hovered.current = false }}
        onClick={() => {
          window.dispatchEvent(new Event("companion:greet"))
          setMessage(GREETING)
        }}
      />
      <div ref={bubble} className="companion-bubble-3d" role="status">
        {message && <p>{message}</p>}
      </div>
    </>
  )
}
