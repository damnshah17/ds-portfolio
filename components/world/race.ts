"use client"

import { useSyncExternalStore } from "react"
import { Vector3 } from "three"

import { islands } from "@/components/world/islands"

/**
 * The Sky Race: ring courses that start and finish at the pink gate, with drifting
 * rocks to dodge. Four courses (Classic, Underbelly, Sky High and a Daily one that
 * changes every day), each with its own best time, splits and ghost.
 * Kept apart from the main world store; the flight controller reads it every frame.
 */

type Point = [number, number, number]

/** The start / finish gate, the same for every course. */
export const gate = new Vector3(0, 14, -34)

export type CourseId = "classic" | "underbelly" | "skyhigh" | "daily"
type CourseDef = { name: string; blurb: string; points: Point[]; obstacles: number[] }

const courseDefs: Record<Exclude<CourseId, "daily">, CourseDef> = {
  classic: {
    name: "Classic",
    blurb: "A loop past every island, with a dip under the Post Office.",
    points: [
      [40, 18, -44],
      [80, 24, -52],
      [110, 16, -18],
      [104, 8, 24],
      [90, -6, 50],
      [58, -36, 66], // under the Post Office
      [24, -12, 80],
      [-14, 8, 90],
      [-50, 20, 96],
      [-84, 14, 60],
      [-102, 22, 10],
      [-72, 36, -36], // over the Journey flag
      [-40, 24, -54],
    ],
    obstacles: [1, 3, 4, 7, 9, 11, 12],
  },
  underbelly: {
    name: "Underbelly",
    blurb: "Low and twisty: under every island and through the cloud sea.",
    points: [
      [36, 2, -42],
      [64, -30, -36],
      [86, -40, -12], // under Work
      [96, -46, 22], // cloud tops
      [62, -38, 64], // under the Post Office
      [20, -47, 60], // cloud tops
      [-14, -36, 40],
      [-48, -38, 64], // under Side Quests
      [-70, -44, 20], // cloud tops
      [-72, -26, -34], // under Journey
      [-40, 4, -46],
    ],
    obstacles: [2, 4, 6, 8],
  },
  skyhigh: {
    name: "Sky High",
    blurb: "High, wide and fast, with long dives between the rings.",
    points: [
      [44, 40, -52],
      [100, 62, -40],
      [130, 50, 20],
      [96, 20, 70], // long dive
      [40, 58, 110],
      [-20, 64, 120],
      [-80, 30, 100], // long dive
      [-120, 55, 40],
      [-110, 62, -40],
      [-60, 40, -70],
      [-30, 22, -48],
    ],
    obstacles: [2, 5, 8],
  },
}

export const COURSE_IDS: CourseId[] = ["classic", "underbelly", "skyhigh", "daily"]

/** Today's date as YYYY-MM-DD (local time): the daily course and its records key off it. */
export function today() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
}

/** A random course, the same for everyone all day: loops round the islands, clear of them. */
function dailyCourse(date: string): CourseDef {
  let seed = 0
  for (const char of date) seed = (seed * 31 + char.charCodeAt(0)) >>> 0
  const random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let t = seed
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  // is this point inside (or too near) an island, top or underside?
  const blocked = (x: number, y: number, z: number) => islands.some((island) => {
    const [ix, iy, iz] = island.position
    const top = iy + 24 // tall props too (the Journey flagpole)
    const bottom = iy - 1 - (island.radius * 1.4 + 1) - 6
    return Math.hypot(x - ix, z - iz) < island.radius + 9 && y < top && y > bottom
  })
  // the straight leg between two rings must be clear too, not just the rings
  const clearLeg = (a: Point, b: Point) => {
    for (let k = 0; k <= 24; k++) {
      const u = k / 24
      if (blocked(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u)) return false
    }
    return true
  }
  const points: Point[] = [[40, 12 + random() * 16, -44]]
  // round the long way: +x, then the far side, then -x, back to the gate
  const count = 8
  for (let i = 0; i < count; i++) {
    const angle = -1.01 + ((i + 0.5 + (random() - 0.5) * 0.5) / count) * 5.2
    const radius = 85 + random() * 45
    const x = Math.round(Math.cos(angle) * radius)
    const z = Math.round(20 + Math.sin(angle) * radius)
    const previous = points[points.length - 1]
    let y = Math.round(-30 + random() * 85)
    for (let tries = 0; tries < 24 && (blocked(x, y, z) || !clearLeg(previous, [x, y, z])); tries++) y = Math.round(-30 + random() * 85)
    points.push([x, Math.min(62, y), z])
  }
  points.push([-40, Math.round(12 + random() * 16), -52])
  // repair: any leg (including gate to first ring and last ring to gate) that still clips
  // an island gets its lower end raised. High enough, every leg clears every island.
  const gatePoint: Point = [gate.x, gate.y, gate.z]
  for (let pass = 0; pass < 40; pass++) {
    let fixed = true
    const path = [gatePoint, ...points, gatePoint]
    for (let i = 0; i < path.length - 1; i++) {
      const [a, b] = [path[i], path[i + 1]]
      if (clearLeg(a, b) && !blocked(...b)) continue
      fixed = false
      const lower = a === gatePoint ? b : b === gatePoint ? a : a[1] <= b[1] ? a : b
      lower[1] = Math.min(62, lower[1] + 6)
    }
    if (fixed) break
  }
  const legs = [2, 3, 4, 5, 6, 7, 8].sort(() => random() - 0.5).slice(0, 3)
  return { name: "Daily", blurb: "A new random course every day. Same for everyone.", points, obstacles: legs }
}

export function courseInfo(id: CourseId) {
  const def = id === "daily" ? dailyCourse(today()) : courseDefs[id]
  return { id, name: def.name, blurb: def.blurb, rings: def.points.length + 1 }
}

export const RING_RADIUS = 4.2

/**
 * The gate always faces the same way (along the Classic course's line through it), so
 * its collider never moves; you can fly through either way.
 */
export const GATE_NORMAL = new Vector3(80, -6, 10).normalize()

/** The course being flown: rings in order, the last one being the gate again (the finish). */
export const rings: Vector3[] = []
/** Each ring faces along the line from the ring before it to the ring after it. */
export const ringDirections: Vector3[] = []
/** Legs (ring index arriving at) that have a rock drifting across them. */
export const obstacleLegs: number[] = []
/** Start a little behind the gate, pointing at the first ring. */
export const raceStartPose = { position: new Vector3(), heading: 0 }

function loadCourse(id: CourseId, reverse: boolean) {
  const def = id === "daily" ? dailyCourse(today()) : courseDefs[id]
  const points = reverse ? [...def.points].reverse() : def.points
  rings.length = 0
  for (const [x, y, z] of points) rings.push(new Vector3(x, y, z))
  rings.push(gate.clone())
  ringDirections.length = 0
  rings.forEach((_, i) => {
    if (i === rings.length - 1) { ringDirections.push(GATE_NORMAL.clone()); return }
    const before = i === 0 ? gate : rings[i - 1]
    ringDirections.push(rings[i + 1].clone().sub(before).normalize())
  })
  obstacleLegs.length = 0
  obstacleLegs.push(...(reverse ? def.obstacles.map((leg) => rings.length - 1 - leg).filter((leg) => leg > 0) : def.obstacles))
  const firstLeg = rings[0].clone().sub(gate).normalize()
  raceStartPose.position.copy(gate).addScaledVector(firstLeg, -12)
  raceStartPose.heading = Math.atan2(-firstLeg.x, -firstLeg.z)
}
loadCourse("classic", false)

export const OBSTACLE_RADIUS = 2.4
export const PENALTY_SECONDS = 2
const COUNTDOWN_MS = 3000

export type RaceStatus = "countdown" | "running" | "finished"
export type RaceState = {
  status: RaceStatus
  course: CourseId
  reverse: boolean
  countdownAt: number
  startedAt: number
  /** Index of the ring to fly through next. */
  next: number
  hits: number
  finishMs: number | null
  best: number | null
  newBest: boolean
  offTrack: boolean
  /** Time (ms from the start) each ring was passed. */
  splits: number[]
  /** The best run's splits, to compare against (null on a first run). */
  bestSplits: number[] | null
}

/** One-shot knock from a rock, consumed by the flight controller. */
export const bump = { pending: false, direction: new Vector3() }

/**
 * Records per course. RECORDS_VERSION changes whenever flight speeds change, so old best
 * times and ghosts (flown at different speeds) don't hang around unbeatable.
 */
const RECORDS_VERSION = "v2"
function keysFor(course: CourseId, reverse: boolean) {
  const name = course === "classic" ? (reverse ? "classic-reverse" : "classic") : course === "daily" ? `daily-${today()}` : course
  const suffix = `:${RECORDS_VERSION}:${name}`
  return { best: `sky-race-best${suffix}`, splits: `sky-race-best-splits${suffix}`, ghost: `sky-race-ghost${suffix}` }
}
let keys = keysFor("classic", false)
/** The ghost is sampled this often (ms). */
export const GHOST_STEP = 100

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
function writeJson(key: string, value: unknown) {
  try { window.localStorage.setItem(key, JSON.stringify(value)) } catch { /* not kept: fine */ }
}

/**
 * Your best run as a path of positions (x, y, z every GHOST_STEP ms), raced against
 * as a ghost; and the run being recorded right now.
 */
export const ghost = { best: null as number[] | null, recording: [] as number[] }
const round = (n: number) => Math.round(n * 10) / 10
function readBest(key = keys.best): number | null {
  try {
    const value = Number(window.localStorage.getItem(key))
    return Number.isFinite(value) && value > 0 ? value : null
  } catch {
    return null
  }
}
function writeBest(ms: number) {
  try { window.localStorage.setItem(keys.best, String(Math.round(ms))) } catch { /* private mode: best time just isn't kept */ }
}

let state: RaceState | null = null
const listeners = new Set<() => void>()
const set = (next: RaceState | null) => {
  state = next
  listeners.forEach((listener) => listener())
}

let lastChoice: { course: CourseId; reverse: boolean } = { course: "classic", reverse: false }

export const race = {
  getState: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  active: () => state !== null,
  /** The course chosen last (what "Race again" flies). */
  get last() { return lastChoice },
  /** A course's best time, for the picker. */
  bestFor: (course: CourseId, reverse = false) => readBest(keysFor(course, reverse).best),
  start: (course: CourseId = lastChoice.course, reverse: boolean = lastChoice.reverse) => {
    const backwards = course === "classic" && reverse
    lastChoice = { course, reverse: backwards }
    loadCourse(course, backwards)
    keys = keysFor(course, backwards)
    ghost.best = readJson<number[]>(keys.ghost)
    ghost.recording = []
    set({
      course,
      reverse: backwards,
      status: "countdown",
      countdownAt: performance.now(),
      startedAt: 0,
      next: 0,
      hits: 0,
      finishMs: null,
      best: readBest(),
      newBest: false,
      offTrack: false,
      splits: [],
      bestSplits: readJson<number[]>(keys.splits),
    })
  },
  /** Called by the referee every GHOST_STEP ms of the run. */
  record: (x: number, y: number, z: number) => {
    if (state?.status === "running") ghost.recording.push(round(x), round(y), round(z))
  },
  /** Called every frame during the countdown; returns true on the frame it turns to "go". */
  tick: (now: number) => {
    if (state?.status !== "countdown" || now < state.countdownAt + COUNTDOWN_MS) return false
    set({ ...state, status: "running", startedAt: now })
    return true
  },
  pass: (now: number) => {
    if (state?.status !== "running") return
    const next = state.next + 1
    const splits = [...state.splits, now - state.startedAt]
    if (next < rings.length) {
      set({ ...state, next, splits })
      return
    }
    const finishMs = now - state.startedAt + state.hits * PENALTY_SECONDS * 1000
    const newBest = state.best === null || finishMs < state.best
    if (newBest) {
      writeBest(finishMs)
      writeJson(keys.splits, splits.map(Math.round))
      writeJson(keys.ghost, ghost.recording)
    }
    set({ ...state, next, splits, status: "finished", finishMs, newBest, best: newBest ? finishMs : state.best, offTrack: false })
  },
  hit: () => {
    if (state?.status === "running") set({ ...state, hits: state.hits + 1 })
  },
  setOffTrack: (offTrack: boolean) => {
    if (state && state.offTrack !== offTrack) set({ ...state, offTrack })
  },
  quit: () => set(null),
  countdownMs: COUNTDOWN_MS,
}

export function useRace<T>(selector: (state: RaceState | null) => T): T {
  return useSyncExternalStore(race.subscribe, () => selector(state), () => selector(null))
}

export const formatTime = (ms: number) => {
  const seconds = ms / 1000
  const minutes = Math.floor(seconds / 60)
  const rest = (seconds % 60).toFixed(2).padStart(5, "0")
  return minutes > 0 ? `${minutes}:${rest}` : `${rest}s`
}
