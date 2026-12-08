/**
 * Tiny particle emitter shared by the flight controller and the race. Particles live in
 * plain arrays; scene/Effects.tsx draws them with one instanced mesh per kind.
 */

export type ParticleKind = "dust" | "feather" | "spark" | "confetti" | "wisp"

export type Particle = {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  size: number
  spin: number
  seed: number
}

export const CAPACITY = 64

export const particles: Record<ParticleKind, Particle[]> = { dust: [], feather: [], spark: [], confetti: [], wisp: [] }

/** Flight state the effects need (speed for wind streaks), written by the flight controller. */
export const flightInfo = { speed: 0, heading: 0, grounded: true, active: false }

/** One-shot requests from the world to the bird (a penguin bouncing it off its head). */
export const nudge = { hop: false }

/** Riding a sky highway (0..1): a gentle tailwind, written by scene/Skyways.tsx. */
export const tailwind = { amount: 0 }

/** How far into the cloud sea the camera is (0..1), for the white-out; written by the flight controller. */
export const whiteout = { amount: 0 }

/** A gust of slipstream (a cloud, a race ring): the flight controller adds a burst of speed. */
export const slipstream = { pending: false }

const lifetimes: Record<ParticleKind, [number, number]> = { dust: [0.6, 1.1], feather: [2.2, 3.4], spark: [0.5, 0.9], confetti: [1.8, 2.8], wisp: [1.2, 1.9] }

export function emit(kind: ParticleKind, x: number, y: number, z: number, count: number, spread = 1) {
  const list = particles[kind]
  const [minLife, maxLife] = lifetimes[kind]
  for (let i = 0; i < count; i++) {
    if (list.length >= CAPACITY) list.shift()
    const angle = Math.random() * Math.PI * 2
    const out = (0.4 + Math.random() * 0.8) * spread
    list.push({
      x,
      y,
      z,
      vx: Math.cos(angle) * out * (kind === "dust" ? 2.2 : 1.4),
      vy: kind === "wisp" ? 0.6 + Math.random() * 0.8 : kind === "dust" ? 0.3 + Math.random() * 0.6 : kind === "spark" ? 1 + Math.random() * 3 : kind === "confetti" ? 3 + Math.random() * 5 : 0.6 + Math.random() * 1.2,
      vz: Math.sin(angle) * out * (kind === "dust" ? 2.2 : 1.4),
      age: 0,
      life: minLife + Math.random() * (maxLife - minLife),
      size: kind === "wisp" ? 0.7 + Math.random() * 0.6 : kind === "dust" ? 0.18 + Math.random() * 0.16 : kind === "spark" ? 0.12 + Math.random() * 0.1 : kind === "confetti" ? 0.9 + Math.random() * 0.4 : 1,
      spin: (Math.random() - 0.5) * 6,
      seed: Math.random() * 10,
    })
  }
}
