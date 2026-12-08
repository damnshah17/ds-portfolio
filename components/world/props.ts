import { journeyItems } from "@/components/data/journey"
import { Vector3 } from "three"

import { featuredProjects, islandById, islandDepth, islands, stumpLocal, type IslandId } from "@/components/world/islands"
import { gate, GATE_NORMAL, RING_RADIUS } from "@/components/world/race"

/**
 * The solid things on each island, in one place so the 3D decor, the bird's physics
 * and the explore stops all agree. Layout is authored in an island's unscaled decor
 * space; `props` converts it to world space.
 */

/** Journey reads bottom-to-top: the first stepping stone is the oldest chapter. */
export const journeyChronological = [...journeyItems].reverse()

export const MONUMENT_DISTANCE = 5.6
/** The Post Office penguin, sized to sit with the bird rather than tower over it. */
export const PENGUIN_SCALE = 0.65
export const monumentAngle = (index: number, total: number) => (index / total) * Math.PI * 2
export const journeyStone = (index: number) => {
  const angle = index * 0.85
  const distance = 6.4 - index * 0.65
  return { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance, height: 0.15 + index * 0.32 }
}

type XZ = [number, number]
/** [x, z, scale] */
type TreeSpot = [number, number, number]

export const layout = {
  hub: {
    signpost: [0, 0] as XZ,
    bench: { at: [2.6, 1.6] as XZ, angle: -0.6 },
    trees: [[-4.5, -3, 1.2], [5, -4, 1], [-5.5, 3.5, 0.9], [3.2, 5.4, 0.75], [5.8, 4.2, 1.1], [-1.8, -6.6, 0.9]] as TreeSpot[],
  },
  work: {
    trees: [[0, 0, 0.8]] as TreeSpot[],
  },
  journey: {
    flag: [0, 0] as XZ,
    trees: [[-4.5, 3.5, 0.8]] as TreeSpot[],
  },
  sidequests: {
    torii: [0, 4.2] as XZ,
    bookshelf: { at: [-4, -1.5] as XZ, angle: 0.7 },
    cube: [3.8, -1.8] as XZ,
    trees: [[6.2, 3.4, 0.9], [-6.2, 3.2, 0.8], [0.5, -6.2, 1]] as TreeSpot[],
  },
  postoffice: {
    mailbox: [-2, 0] as XZ,
    penguin: [1.2, 0.4] as XZ,
    letters: [0.2, 2] as XZ,
    board: [0.4, -3.4] as XZ,
    trees: [[4, -3, 0.9], [-4.5, -3.5, 0.7], [5.6, 3.6, 0.8]] as TreeSpot[],
  },
} as const

export type Shape = { kind: "circle"; r: number } | { kind: "box"; hx: number; hz: number; angle: number }

export type Prop = {
  id: string
  island: IslandId
  /** World-space centre on the ground. */
  x: number
  z: number
  shape: Shape
  /** World-space vertical extent. */
  bottom: number
  top: number
  /** The bird can stand on top. */
  perch: boolean
  /** Explore stop this object opens, if it's one of the island's points of interest. */
  stop?: number
  label?: string
}

/** Sideways offset of (x, z) from the shape, in the shape's local frame. */
function local(prop: Prop, x: number, z: number) {
  const dx = x - prop.x
  const dz = z - prop.z
  if (prop.shape.kind === "circle") return { dx, dz }
  const c = Math.cos(prop.shape.angle)
  const s = Math.sin(prop.shape.angle)
  return { dx: dx * c - dz * s, dz: dx * s + dz * c }
}

/** Horizontal distance from (x, z) to the shape's edge (0 when inside). */
export function edgeDistance(prop: Prop, x: number, z: number) {
  const { dx, dz } = local(prop, x, z)
  if (prop.shape.kind === "circle") return Math.max(0, Math.hypot(dx, dz) - prop.shape.r)
  return Math.hypot(Math.max(0, Math.abs(dx) - prop.shape.hx), Math.max(0, Math.abs(dz) - prop.shape.hz))
}

/** Is (x, z) within `margin` of the shape? */
export function inside(prop: Prop, x: number, z: number, margin = 0) {
  const { dx, dz } = local(prop, x, z)
  if (prop.shape.kind === "circle") return dx * dx + dz * dz < (prop.shape.r + margin) ** 2
  return Math.abs(dx) < prop.shape.hx + margin && Math.abs(dz) < prop.shape.hz + margin
}

/** Where (x, z) has to move to sit `margin` outside the shape. */
export function pushOut(prop: Prop, x: number, z: number, margin: number): [number, number] {
  if (prop.shape.kind === "circle") {
    const dx = x - prop.x
    const dz = z - prop.z
    const d = Math.hypot(dx, dz) || 0.001
    const r = prop.shape.r + margin
    return [prop.x + (dx / d) * r, prop.z + (dz / d) * r]
  }
  const { dx, dz } = local(prop, x, z)
  const hx = prop.shape.hx + margin
  const hz = prop.shape.hz + margin
  // leave through the nearest face
  let lx = dx
  let lz = dz
  if (hx - Math.abs(dx) < hz - Math.abs(dz)) lx = Math.sign(dx || 1) * hx
  else lz = Math.sign(dz || 1) * hz
  const c = Math.cos(prop.shape.angle)
  const s = Math.sin(prop.shape.angle)
  return [prop.x + lx * c + lz * s, prop.z - lx * s + lz * c]
}

function build(): Prop[] {
  const list: Prop[] = []
  const add = (
    island: IslandId,
    id: string,
    [lx, lz]: XZ,
    shape: Shape,
    bottom: number,
    top: number,
    extra: Partial<Pick<Prop, "perch" | "stop" | "label">> = {},
  ) => {
    const { position: [ix, iy, iz], decorScale: s } = islandById[island]
    const scaled: Shape = shape.kind === "circle" ? { kind: "circle", r: shape.r * s } : { ...shape, hx: shape.hx * s, hz: shape.hz * s }
    list.push({ id: `${island}:${id}`, island, x: ix + lx * s, z: iz + lz * s, shape: scaled, bottom: iy + bottom * s, top: iy + top * s, perch: false, ...extra })
  }
  const circle = (r: number): Shape => ({ kind: "circle", r })
  const box = (hx: number, hz: number, angle = 0): Shape => ({ kind: "box", hx, hz, angle })
  const trees = (island: IslandId, spots: readonly TreeSpot[]) => spots.forEach(([x, z, k], i) => {
    add(island, `tree${i}`, [x, z], circle(0.26 * k), 0, 0.9 * k)
    add(island, `canopy${i}`, [x, z], circle(0.95 * k), 0.9 * k, 3.0 * k)
    add(island, `treetop${i}`, [x, z], circle(0.45 * k), 3.0 * k, 3.35 * k, { perch: true }) // a lookout
  })

  // hub
  const hub = layout.hub
  add("hub", "signpost", hub.signpost, circle(0.3), 0, 3.4, { perch: true, stop: 0, label: "About me" })
  add("hub", "stump", [stumpLocal[0], stumpLocal[2]], circle(0.7), 0, stumpLocal[1], { perch: true })
  add("hub", "bench", hub.bench.at, box(0.9, 0.3, hub.bench.angle), 0, 0.62, { perch: true, stop: 1, label: "What I'm up to" })
  trees("hub", hub.trees)

  // work: a pedestal per project, with its shape floating above
  featuredProjects.forEach((project, i) => {
    const a = monumentAngle(i, featuredProjects.length)
    const at: XZ = [Math.cos(a) * MONUMENT_DISTANCE, Math.sin(a) * MONUMENT_DISTANCE]
    add("work", `pedestal${i}`, at, circle(0.72), 0, 1, { perch: true, stop: i, label: project.title })
    add("work", `shape${i}`, at, circle(0.9), 1.25, 3.4)
  })
  trees("work", layout.work.trees)

  // journey: stepping stones up to the flag
  journeyChronological.forEach((item, i) => {
    const stone = journeyStone(Math.min(i, 6))
    add("journey", `stone${i}`, [stone.x, stone.z], circle(0.78), 0, stone.height, { perch: true, stop: i, label: item.title })
  })
  const last = journeyChronological.length - 1
  add("journey", "flagbase", layout.journey.flag, circle(1.5), 0, 2.4, { perch: true, stop: last, label: "Where I am now" })
  add("journey", "flagpole", layout.journey.flag, circle(0.2), 2.4, 7.6, { perch: true })
  trees("journey", layout.journey.trees)

  // side quests
  const sq = layout.sidequests
  for (const x of [-1.5, 1.5]) add("sidequests", `post${x}`, [sq.torii[0] + x, sq.torii[1]], circle(0.26), 0, 3.4)
  add("sidequests", "torii", sq.torii, box(2.2, 0.24), 3.4, 3.72, { perch: true, stop: 0, label: "Training corner" })
  add("sidequests", "bookshelf", sq.bookshelf.at, box(1.02, 0.32, sq.bookshelf.angle), 0, 2.52, { perch: true, stop: 1, label: "The shelf" })
  add("sidequests", "pedestal", sq.cube, circle(0.95), 0, 1, { perch: true, stop: 2, label: "Hobbies" })
  add("sidequests", "cube", sq.cube, circle(0.85), 1.7, 3.1)
  trees("sidequests", sq.trees)

  // post office
  const po = layout.postoffice
  add("postoffice", "penguin", po.penguin, circle(0.85 * PENGUIN_SCALE), 0, 2.05 * PENGUIN_SCALE, { perch: true, stop: 0, label: "Sign the guestbook" })
  add("postoffice", "mailbox", po.mailbox, box(0.46, 0.72), 0, 2.9, { perch: true, stop: 1, label: "Get in touch" })
  add("postoffice", "letters", po.letters, circle(0.45), 0, 0.3, { perch: true })
  add("postoffice", "board", po.board, box(1.05, 0.12), 0, 2.3, { perch: true })
  trees("postoffice", po.trees)

  return list
}

export const props = build()

/** Each island's points of interest, ordered by stop index. */
export function stopProps(island: IslandId) {
  return props
    .filter((prop) => prop.island === island && prop.stop !== undefined)
    .sort((a, b) => (a.stop ?? 0) - (b.stop ?? 0))
}

/** Highest surface (feet height) under (x, z) that's no more than `step` above `feet`. */
export function surfaceAt(x: number, z: number, feet: number, step: number) {
  let y = -Infinity
  let island: IslandId | null = null
  let prop: Prop | null = null
  for (const candidate of islands) {
    const [ix, top, iz] = candidate.position
    if (top > feet + step || top <= y) continue
    if (Math.hypot(x - ix, z - iz) < candidate.radius - 0.4) {
      y = top
      island = candidate.id
    }
  }
  for (const candidate of props) {
    if (!candidate.perch || candidate.top > feet + step || candidate.top <= y) continue
    if (inside(candidate, x, z, 0.12)) {
      y = candidate.top
      island = candidate.island
      prop = candidate
    }
  }
  return { y, island, prop }
}

const gateNormal = GATE_NORMAL
const GATE_RADIUS = RING_RADIUS + 0.9
const GATE_TUBE = 0.9
const relative = new Vector3()

/** Is this point inside something solid: an island, an object on one, or the race gate? */
export function solidAt(x: number, y: number, z: number, margin = 0.35) {
  for (const island of islands) {
    const [ix, top, iz] = island.position
    const bottom = top - 1 - islandDepth(island)
    if (y > top + margin || y < bottom) continue
    const radiusHere = y > top - 1 ? island.radius : island.radius * ((y - bottom) / (top - 1 - bottom))
    if (Math.hypot(x - ix, z - iz) < radiusHere + margin) return true
  }
  for (const prop of props) {
    if (y > prop.top + margin || y < prop.bottom - margin) continue
    if (inside(prop, x, z, margin)) return true
  }
  relative.set(x - gate.x, y - gate.y, z - gate.z)
  const along = relative.dot(gateNormal)
  const radial = relative.addScaledVector(gateNormal, -along).length()
  return Math.hypot(radial - GATE_RADIUS, along) < GATE_TUBE + margin
}

/** How far (0..1) along the line from `from` to `to` you get before hitting something. */
export function clearFraction(from: Vector3, to: Vector3, margin = 0.35, steps = 24) {
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    if (solidAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, from.z + (to.z - from.z) * t, margin)) return (i - 1) / steps
  }
  return 1
}
