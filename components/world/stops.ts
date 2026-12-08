import { Vector3 } from "three"

import { islandById, type IslandId } from "@/components/world/islands"
import { clearFraction, props, stopProps, type Prop } from "@/components/world/props"

export { journeyChronological, journeyStone, MONUMENT_DISTANCE, monumentAngle } from "@/components/world/props"

/**
 * Explore "stops": the points of interest on an island. Each stop says where the
 * bird stands, what the camera frames, and where it looks from. Content for a
 * stop is looked up by index (see ExploreOverlay).
 */
export type Stop = {
  /** Where the bird stands (its centre, feet on the surface). */
  bird: Vector3
  camera: Vector3
  look: Vector3
  label: string
}

const BIRD_FEET = 0.66
/** Room the bird takes up standing on something. */
const BIRD_HEIGHT = 1.6
/** tan(half the vertical field of view); the world camera's fov is 55°. */
const HALF_FOV = Math.tan((55 / 2) * (Math.PI / 180))
const up = new Vector3(0, 1, 0)

/** Objects with something above them (a floating shape, a tall pole, a penguin): stand beside, not on. */
const beside = new Set(["work:pedestal", "hub:signpost", "sidequests:pedestal", "postoffice:penguin"])
const kind = (prop: Prop) => prop.id.replace(/\d+$/, "")

/** Hand-picked viewing directions where the default would hide something behind the object. */
const views: Record<string, [number, number]> = {
  // from the front of the island, so the mailbox isn't hidden behind the penguin
  "postoffice:penguin": [0.35, 1],
}

/** The way an object faces: a box's front, otherwise outward from the island centre. */
function frame(prop: Prop) {
  const island = islandById[prop.island]
  const view = views[kind(prop)]
  const outward = view
    ? new Vector3(view[0], 0, view[1])
    : prop.shape.kind === "box"
      ? new Vector3(Math.sin(prop.shape.angle), 0, Math.cos(prop.shape.angle))
      : new Vector3(prop.x - island.position[0], 0, prop.z - island.position[2])
  if (outward.lengthSq() < 1e-4) outward.set(0, 0, 1)
  outward.normalize()
  // screen-right when looking back along -outward
  const right = new Vector3(outward.z, 0, -outward.x)
  return { outward, right }
}

/** Top of everything stacked on this spot (a pedestal and the shape floating over it). */
function stackTop(prop: Prop) {
  let top = prop.top
  for (const other of props) {
    if (other.island === prop.island && Math.hypot(other.x - prop.x, other.z - prop.z) < 0.3) top = Math.max(top, other.top)
  }
  return top
}

function build(island: IslandId): Stop[] {
  const ground = islandById[island].position[1]
  const seen = new Set<number>()
  const stops: Stop[] = []
  for (const prop of stopProps(island)) {
    if (prop.stop === undefined || seen.has(prop.stop)) continue
    seen.add(prop.stop)
    const { outward, right } = frame(prop)
    const besideIt = beside.has(kind(prop))
    const width = prop.shape.kind === "circle" ? prop.shape.r : prop.shape.hx
    const depth = prop.shape.kind === "circle" ? prop.shape.r : prop.shape.hz
    const base = new Vector3(prop.x, ground, prop.z)

    // the bird: on top of it, or at its foot on the camera's side (between object and card)
    const bird = besideIt
      ? base.clone().addScaledVector(right, width + 1).addScaledVector(outward, depth * 0.6 + 0.9).addScaledVector(up, BIRD_FEET)
      : new Vector3(prop.x, prop.top + BIRD_FEET, prop.z)

    // fit the whole subject (object plus bird) in frame, with a little air above and below
    const height = (besideIt ? stackTop(prop) : prop.top + BIRD_HEIGHT) - ground
    const distance = Math.max(7.5, (height * 0.62) / HALF_FOV, width * 1.7) + depth
    // the object sits in the left third; the card has the right
    const shift = right.clone().multiplyScalar(distance * 0.3)
    const centre = base.clone().addScaledVector(up, height * 0.5)
    const look = centre.clone().add(shift)
    const camera = centre.clone().addScaledVector(outward, distance).addScaledVector(up, 1 + height * 0.12).add(shift)

    // a tree or a sign in the way: come in closer rather than look through it
    const clear = clearFraction(look, camera, 0.5)
    if (clear < 1) camera.lerpVectors(look, camera, Math.max(0.4, clear - 0.04))

    stops.push({ bird, camera, look, label: prop.label ?? "" })
  }
  return stops
}

const cache = new Map<IslandId, Stop[]>()

export function stopsFor(island: IslandId): Stop[] {
  let stops = cache.get(island)
  if (!stops) {
    stops = build(island)
    cache.set(island, stops)
  }
  return stops
}
