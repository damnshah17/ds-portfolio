"use client"

import { useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { CatmullRomCurve3, MathUtils, Vector3, type Group, type PerspectiveCamera } from "three"

import { islandById, islandDepth, islands, perchSpot, type IslandId } from "@/components/world/islands"
import { input, readInput, world, type Trick } from "@/components/world/store"
import { stopsFor } from "@/components/world/stops"
import { clearFraction, edgeDistance, solidAt, inside, props, pushOut, surfaceAt, type Prop } from "@/components/world/props"
import { bump, race, raceStartPose } from "@/components/world/race"
import { emit, flightInfo, nudge, slipstream, tailwind, whiteout } from "@/components/world/fx"
import { CLOUD_SEA_FLOOR, CLOUD_SEA_Y } from "@/components/world/cloudsea"
import { sound } from "@/components/world/audio"
import { Bird, type BirdMotion } from "@/components/world/scene/Bird"
import { useGoldenBird } from "@/components/world/feathers"

const BIRD_SCALE = 0.62
const MAX_SPEED = 16
/** Holding Shift with W: a proper stoop, much faster than cruising. */
const DIVE_SPEED = 28
/** Slowest the autopilot flies on its final approach. */
const APPROACH_SPEED = 6.5
/** With no flap held, the bird can't hang in the air: it sinks this fast, wings spread. */
const SINK_RATE = 1.6
/** Let go and the bird glides on, bleeding speed over a few seconds (air drag). */
const GLIDE_DRAG = 0.35
const WALK_SPEED = 4.6
/** Take-off speed of a hop, and the gravity that brings it back down. */
const HOP_SPEED = 7
const GRAVITY = 15
/** Hold Space this long during a hop and it turns into real flight. */
const HOP_TO_FLIGHT = 0.22
/** Below this height over the grass, a descending bird flares to land. */
const FLARE_HEIGHT = 3.5
/** Centre-of-body height above whatever the bird is standing on. */
const FEET = 0.66
const TURN_RATE = 1.5
/** Holding S in the air: back-flap. Brakes to a hover, then drifts slowly backwards. */
const BACK_SPEED = 2.6
/** Coming in to land: braking wingbeats bleed speed down to about this before touchdown. */
const LANDING_SPEED = 4
const CLIMB_RATE = 15
const MAX_Y = 70
const WORLD_RADIUS = 175
const CLEARANCE = FEET
const NEAR_MARGIN = 8
const NEAR_HEIGHT = 20
const TAKEOFF_TIME = 1.6
const IDLE_DELAY = 4
const ARRIVAL_TIME = 1.25
/** Tallest ledge the bird walks straight up onto; anything higher needs a hop. */
const STEP = 0.45
/** How wide and tall the bird is, for bumping into things. */
const BODY_RADIUS = 0.38
const BODY_HEIGHT = 1.45
/** Camera arm: never closer to the bird than this, and how far it keeps from walls. */
const MIN_ARM = 1.6
const BASE_FOV = 55
const UP = new Vector3(0, 1, 0)
/** Stand this close to something you can explore and it's in focus. */
const FOCUS_RANGE = 2.4
/** Where the bird is right now; the sun's shadow camera follows it. */
export const birdPosition = new Vector3()
/** What the shadow-casting sun centres on: the bird, or the view during the intro fly-by. */
export const shadowFocus = new Vector3()

/**
 * The intro fly-by: while the intro card is up, the camera drifts slowly round all five
 * islands (camera path and look path share one parameter). Off with reduced motion.
 */
const CINEMA_SECONDS = 96
const cinemaCamera = new CatmullRomCurve3([
  [-28, 16, 34], [40, 20, -60], [125, 16, 10], [100, 10, 95], [10, -8, 92],
  [-90, 18, 100], [-115, 22, 0], [-40, 26, -80], [-10, 22, -50],
].map(([x, y, z]) => new Vector3(x, y, z)), true, "centripetal")
const cinemaLook = new CatmullRomCurve3([
  [0, 3, 0], [80, 8, -22], [80, 6, -22], [58, 3, 66], [40, -4, 66],
  [-50, 5, 66], [-72, 14, -36], [-72, 12, -36], [0, 4, 0],
].map(([x, y, z]) => new Vector3(x, y, z)), true, "centripetal")

/** Feet-to-centre distance of the scaled bird, so it stands on the stump. */
const PERCH = new Vector3(perchSpot[0], perchSpot[1] + FEET, perchSpot[2])

const trickDuration: Record<Trick, number> = { backflip: 0.8, "roll-left": 0.75, "roll-right": 0.75, spin: 0.9, loop: 1.3 }

const damp = (current: number, target: number, lambda: number, dt: number) => MathUtils.damp(current, target, lambda, dt)
const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const easeOut = (t: number) => 1 - (1 - t) ** 3

function setFov(camera: PerspectiveCamera, target: number, dt: number) {
  if (!camera.isPerspectiveCamera || Math.abs(camera.fov - target) < 0.01) return
  camera.fov = damp(camera.fov, target, 3, dt)
  camera.updateProjectionMatrix()
}

/** Keeps the bird out of island volumes (a grass disc on top of a downward cone). */
function resolveIslands(position: Vector3) {
  for (const island of islands) {
    const [ix, top, iz] = island.position
    const bottom = top - 1 - islandDepth(island)
    if (position.y > top + CLEARANCE || position.y < bottom) continue
    const dx = position.x - ix
    const dz = position.z - iz
    const distance = Math.hypot(dx, dz)
    // radius of the island at this height (full radius at the grass, shrinking to the tip)
    const radiusHere = position.y > top - 1 ? island.radius : island.radius * ((position.y - bottom) / (top - 1 - bottom))
    const limit = radiusHere + 0.9
    if (distance >= limit) continue
    if (position.y > top - 2.5) {
      position.y = top + CLEARANCE
    } else {
      const scale = limit / Math.max(distance, 0.001)
      position.x = ix + dx * scale
      position.z = iz + dz * scale
    }
  }
}

/** Solid objects in the air: fly round them, and brushing the top of one lifts you over it. */
function resolveProps(position: Vector3) {
  for (const prop of props) {
    const feet = position.y - FEET
    if (feet >= prop.top || feet + BODY_HEIGHT < prop.bottom) continue
    if (!inside(prop, position.x, position.z, BODY_RADIUS)) continue
    if (feet > prop.top - 0.6) {
      position.y = prop.top + FEET
    } else {
      const [x, z] = pushOut(prop, position.x, position.z, BODY_RADIUS)
      position.x = x
      position.z = z
    }
  }
}

/** On foot: low things can be stepped onto, anything taller is in the way. */
function blockWalk(x: number, z: number, feet: number): [number, number] {
  for (const prop of props) {
    if (prop.top <= feet + STEP || prop.bottom >= feet + BODY_HEIGHT) continue
    if (inside(prop, x, z, BODY_RADIUS)) [x, z] = pushOut(prop, x, z, BODY_RADIUS)
  }
  return [x, z]
}

/** The explorable object nearest the bird's feet on this island. */
function findFocus(x: number, z: number, feet: number, island: IslandId): Prop | null {
  let best: Prop | null = null
  let bestDistance = FOCUS_RANGE
  for (const prop of props) {
    if (prop.stop === undefined || prop.island !== island) continue
    const vertical = Math.max(0, feet - prop.top - 0.2, prop.bottom - (feet + BODY_HEIGHT))
    const distance = edgeDistance(prop, x, z) + vertical
    if (distance < bestDistance) {
      best = prop
      bestDistance = distance
    }
  }
  return best
}

function findNearby(position: Vector3): IslandId | null {
  let best: IslandId | null = null
  let bestDistance = Infinity
  for (const island of islands) {
    const [ix, top, iz] = island.position
    const distance = Math.hypot(position.x - ix, position.z - iz)
    const height = position.y - top
    if (distance < island.radius + NEAR_MARGIN && height > -2 && height < NEAR_HEIGHT && distance < bestDistance) {
      best = island.id
      bestDistance = distance
    }
  }
  return best
}

type FlightProps = {
  /** "preview" is the classic-site portal: perched forever, no store writes. */
  mode: "world" | "preview"
  reducedMotion: boolean
}

export function Flight({ mode, reducedMotion }: FlightProps) {
  const bird = useRef<Group>(null)
  const motion = useRef<BirdMotion>({ effort: 0, perched: true })
  const camera = useThree((state) => state.camera)
  const golden = useGoldenBird()

  const sim = useRef({
    position: PERCH.clone(),
    heading: Math.PI,
    speed: 0,
    climb: 0,
    bank: 0,
    takeoff: 0,
    idle: 0,
    loopCharge: 0,
    trick: null as { type: Trick; t: number } | null,
    arrival: null as { island: IslandId; t: number } | null,
    autopilotFor: null as IslandId | null,
    autopilotTarget: new Vector3(),
    // camera rig: yaw of the camera around the bird in world space
    camYaw: Math.PI * 2,
    camDistance: 7.5,
    camHeight: 1.9,
    lookAhead: 0,
    lookHeight: -0.9,
    lookAt: new Vector3(),
    cameraReady: false,
    // explore: which stop we're at, and the hop that gets us there
    exploreKey: null as string | null,
    hopFrom: new Vector3(),
    hopTo: new Vector3(),
    hopT: 1,
    hopDuration: 1,
    // standing on an island's grass (or null in the air)
    grounded: null as IslandId | null,
    stride: 0,
    hop: false,
    spaceHeld: 0,
    hopFlap: 0,
    // feet height of whatever it's standing on (grass, a stone, a branch...)
    ground: 0,
    peckTimer: 3,
    pecked: true,
    focusId: null as string | null,
    // sound and feathers keep time with the wingbeat
    flapPhase: 0,
    chirpTimer: 4,
    racing: false,
    // camera arm length after pulling in for obstacles
    arm: 9,
    // on foot, turning round to walk away from the camera
    reorient: false,
    nextSparkle: 0,
    nextWisp: 0,
    /** Nose-up tilt while back-flapping or flaring to land. */
    pitch: 0,
    notice: null as string | null,
    boost: 0,
  })
  const scratch = useRef({ desiredCamera: new Vector3(), desiredLook: new Vector3(), toCamera: new Vector3(), pivot: new Vector3() })

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 1 / 20)
    const s = sim.current
    const state = world.getState()
    // a reading panel is open, or photo mode has the camera: the bird holds still
    if (mode === "world" && (state.panel || state.photo)) return
    const phase = mode === "preview" ? "intro" : state.phase
    motion.current.walk = 0
    motion.current.flare = 0
    motion.current.backflap = 0
    // standing (or perched): level out again after a nose-up landing
    if (s.grounded || phase !== "flying") s.pitch = damp(s.pitch, 0, 8, dt)
    motion.current.turn = 0
    motion.current.look = 0

    // camera targets; yaw offset is relative to heading (0 = behind, PI = in front)
    let camOffset = 0
    let camYawRate = 3
    let distance = 9 + Math.abs(s.speed) * 0.18
    let height = 3.6
    let ahead = 3
    let lookHeight = 0.6

    if (phase === "intro") {
      // ---------- perched on the stump, posing for the camera ----------
      s.position.copy(PERCH)
      s.heading = Math.PI
      s.speed = s.climb = s.bank = 0
      motion.current.perched = true
      motion.current.effort = 0
      camOffset = Math.PI + (reducedMotion ? 0.5 : Math.sin(clock.elapsedTime * 0.25) * 0.75)
      camYawRate = 2
      distance = mode === "preview" ? 9.5 : 7.5
      height = mode === "preview" ? 2.8 : 1.9
      ahead = 0
      lookHeight = mode === "preview" ? 0.3 : -0.9 // keep the bird above the intro card
    } else if (phase === "takeoff") {
      // ---------- hop up and turn around so the camera ends up behind ----------
      // coming from the fly-by: cut straight to the bird rather than swooping across the world
      if (s.takeoff === 0 && mode === "world" && !reducedMotion) s.cameraReady = false
      s.takeoff += dt
      const p = Math.min(1, s.takeoff / TAKEOFF_TIME)
      const e = easeInOut(p)
      motion.current.perched = p < 0.12
      motion.current.effort = 1
      s.heading = Math.PI * (1 - e)
      s.position.set(PERCH.x, PERCH.y + easeOut(p) * 4.6, PERCH.z - e * 2)
      camOffset = -s.heading // keeps the camera's world yaw fixed while the bird turns
      camYawRate = 6
      distance = MathUtils.lerp(7.5, 9, e)
      height = MathUtils.lerp(1.9, 3.6, e)
      ahead = 3 * e
      if (p >= 1) {
        s.speed = 7
        s.idle = 0
        world.setPhase("flying")
      }
    } else if (mode === "world" && state.explore) {
      // ---------- exploring: hop between stops, camera frames each one ----------
      const stops = stopsFor(state.explore.island)
      const stop = stops[state.explore.index]
      const key = `${state.explore.island}:${state.explore.index}`
      if (s.exploreKey !== key) {
        s.exploreKey = key
        s.hopFrom.copy(s.position)
        s.hopTo.copy(stop.bird)
        s.hopT = 0
        s.hopDuration = MathUtils.clamp(s.hopFrom.distanceTo(s.hopTo) / 9, 0.55, 1.6)
        s.trick = null
        s.arrival = null
      }
      s.hopT = Math.min(1, s.hopT + dt / s.hopDuration)
      const e = reducedMotion ? 1 : easeInOut(s.hopT)
      const arc = Math.sin(Math.PI * e) * (1.2 + s.hopFrom.distanceTo(s.hopTo) * 0.12)
      s.position.lerpVectors(s.hopFrom, s.hopTo, e)
      s.position.y += reducedMotion ? 0 : arc
      const hopping = s.hopT < 1
      if (hopping) s.pecked = false
      else if (!s.pecked) {
        s.pecked = true
        motion.current.peckAt = clock.elapsedTime // a curious peck at what it came to see
      }
      motion.current.perched = !hopping
      motion.current.effort = hopping ? 0.8 : 0

      // face three-quarters toward the camera
      const toCamera = scratch.current.toCamera.copy(stop.camera).sub(s.position)
      const facing = Math.atan2(-toCamera.x, -toCamera.z) + 0.55
      s.heading += wrapAngle(facing - s.heading) * (1 - Math.exp(-6 * dt))
      s.speed = s.climb = s.bank = 0
      s.idle = 0

      birdPosition.copy(s.position)
      shadowFocus.copy(s.position)
      if (bird.current) {
        bird.current.position.copy(s.position)
        bird.current.rotation.set(0, s.heading, 0, "YXZ")
      }
      setFov(camera as PerspectiveCamera, BASE_FOV, dt)
      const glide = reducedMotion ? 1 : 1 - Math.exp(-2.6 * dt)
      camera.position.lerp(stop.camera, glide)
      s.lookAt.lerp(stop.look, reducedMotion ? 1 : 1 - Math.exp(-3.4 * dt))
      camera.lookAt(s.lookAt)
      return
    } else {
      // ---------- free flight & walking ----------
      if (s.exploreKey) {
        // just left explore mode: we're standing at the stop, so stay on the ground
        s.exploreKey = null
        s.camYaw = Math.atan2(camera.position.x - s.position.x, camera.position.z - s.position.z)
        s.heading = s.camYaw
        s.camDistance = Math.hypot(camera.position.x - s.position.x, camera.position.z - s.position.z)
        s.camHeight = camera.position.y - s.position.y
        s.arm = Math.hypot(s.camDistance, s.camHeight)
        s.lookAhead = 0
        s.speed = 0
        const below = surfaceAt(s.position.x, s.position.z, s.position.y - FEET, 0.4)
        s.grounded = below.island
        s.ground = below.y
      }

      const control = readInput()
      const manual = Math.abs(control.forward) + Math.abs(control.turn) + Math.abs(control.vertical) > 0.05
      if (manual && state.autopilot) world.setAutopilot(null)
      if (manual) s.arrival = null
      const autopilot = manual ? null : state.autopilot

      if (input.trick) {
        if (!s.trick && !s.grounded) s.trick = { type: input.trick, t: 0 } // tricks are an air thing
        input.trick = null
      }

      let turn = control.turn
      const raceState = mode === "world" ? race.getState() : null
      if (raceState && state.autopilot) world.setAutopilot(null)
      const racing = raceState !== null && raceState.status !== "finished"
      if (racing && !s.racing) s.trick = null
      s.racing = racing

      if (raceState?.status === "countdown") {
        // ---- on the start line: hover in place, facing the first ring ----
        s.position.copy(raceStartPose.position)
        s.heading = raceStartPose.heading
        s.speed = 0
        s.climb = 0
        s.bank = 0
        s.grounded = null
        s.hop = false
        s.arrival = null
        motion.current.perched = false
        motion.current.glide = false
        motion.current.effort = 0.7
        s.camYaw = s.heading
      } else if (s.grounded) {
        // ---- standing on the grass: hop-walk, turn, or jump back into the air ----
        const island = islandById[s.grounded]
        const groundY = s.ground + FEET
        if (s.notice) {
          s.notice = null
          if (mode === "world") world.setNotice(null)
        }
        motion.current.perched = true
        motion.current.glide = false
        motion.current.effort = 0

        if (autopilot === s.grounded && !s.arrival) {
          // already here: just say hello and open the island
          world.setAutopilot(null)
          s.arrival = { island: s.grounded, t: 0 }
          if (!reducedMotion) s.trick = { type: "spin", t: 0 }
        }

        // on the grass: W/S walk, A/D turn, Space hops (hold it to fly)
        if (s.arrival) turn = 0
        // W always walks away from the camera: if it's round the front, turn to face away first
        const offBehind = Math.abs(wrapAngle(s.camYaw - s.heading))
        if (control.forward > 0.05 && Math.abs(s.speed) < 0.5 && offBehind > 1.3 && !s.arrival) s.reorient = true
        if (s.reorient) {
          s.heading += wrapAngle(s.camYaw - s.heading) * (1 - Math.exp(-12 * dt))
          if (offBehind < 0.3 || control.forward <= 0.05) s.reorient = false
        }
        const walkTarget = s.arrival || s.reorient ? 0 : control.forward > 0 ? control.forward * WALK_SPEED : control.forward * WALK_SPEED * 0.5
        s.heading += turn * 2.6 * dt
        s.speed = damp(s.speed, walkTarget, 8, dt)
        let nx = s.position.x - Math.sin(s.heading) * s.speed * dt
        let nz = s.position.z - Math.cos(s.heading) * s.speed * dt
        // bump into anything taller than a step
        ;[nx, nz] = blockWalk(nx, nz, s.ground)
        if (s.ground <= island.position[1] + 0.01) {
          // on the grass: stop at the cliff edge rather than strolling off it
          const dx = nx - island.position[0]
          const dz = nz - island.position[2]
          const r = Math.hypot(dx, dz)
          const limit = island.radius - 0.8
          if (r > limit) { nx = island.position[0] + (dx / r) * limit; nz = island.position[2] + (dz / r) * limit }
        }
        // advance the walk cycle by distance covered, so the feet don't skate
        s.stride += Math.hypot(nx - s.position.x, nz - s.position.z) * 5
        const surface = surfaceAt(nx, nz, s.ground, STEP)
        if (!surface.island || surface.y < s.ground - 0.05) {
          // walked off the edge of a stone, a bench, a branch: drop down, wings ready
          s.position.set(nx, groundY, nz)
          s.grounded = null
          s.hop = true
          s.climb = 0
          s.spaceHeld = 0
          s.hopFlap = 0
        } else {
          s.ground = surface.y
          s.grounded = surface.island
          s.position.set(nx, s.ground + FEET, nz)
        }
        s.climb = 0
        s.bank = damp(s.bank, 0, 8, dt)
        motion.current.walk = Math.min(1, Math.abs(s.speed) / WALK_SPEED)
        motion.current.stride = s.stride
        motion.current.turn = turn

        const leaving = s.grounded !== null && autopilot !== null && autopilot !== s.grounded
        if (!s.grounded) {
          // already dropping off a ledge
        } else if (leaving) {
          // autopilot elsewhere: a proper take-off
          s.grounded = null
          s.hop = false
          s.climb = 6
          s.speed = 5
          s.arrival = null
        } else if (control.vertical > 0.3 || nudge.hop) {
          // hop: a jump with one wingbeat; keep holding Space and it becomes flight
          nudge.hop = false
          s.grounded = null
          s.hop = true
          s.spaceHeld = 0
          s.hopFlap = 0.28
          s.climb = HOP_SPEED
          if (mode === "world") {
            emit("dust", s.position.x, s.ground + 0.05, s.position.z, 4, 0.6)
            sound.flap(0.6)
          }
          s.arrival = null
        }
      } else {
        // ---- airborne: full control. W flies, S brakes, Space flaps up, Shift dives.
        // Let go and drag slows it down; without flapping it sinks gently, wings spread.
        const diving = control.vertical < -0.05 && control.forward > 0.05
        let targetSpeed = control.forward > 0 ? control.forward * (diving ? DIVE_SPEED : MAX_SPEED) : 0
        // full wingbeats hold height; gliding sinks gently; Shift dives
        const braking = control.forward < -0.05
        // back-flapping (S): brake, hang there, then creep backwards like a bird backing off a perch
        if (braking) targetSpeed = control.forward * BACK_SPEED
        // gliding is a trade of height for speed: the slower you glide, the faster you sink
        const glideSink = SINK_RATE + Math.max(0, 8 - Math.abs(s.speed)) * 0.3
        let targetClimb = control.vertical > 0
          ? control.vertical * CLIMB_RATE
          : control.vertical < 0 ? control.vertical * CLIMB_RATE * 1.2
          : braking ? -0.4 // hard wingbeats nearly hold you up
          : control.forward > 0.6 ? 0 : -glideSink
        // pulling up out of a fast dive: the speed carries you up (and is spent doing it)
        if (control.vertical > 0.05 && s.speed > MAX_SPEED) {
          targetClimb += (s.speed - MAX_SPEED) * 0.5
          s.speed -= (s.speed - MAX_SPEED) * 0.8 * dt
        }
        if (bump.pending) {
          bump.pending = false
          s.speed *= 0.3
          s.position.addScaledVector(bump.direction, 1.2)
          s.climb = bump.direction.y * 5
          s.trick = null
        }
        if (raceState?.status === "running" && s.speed < 4 && control.forward > 0 && !s.grounded) s.speed = Math.max(s.speed, 4)
        nudge.hop = false // only means something on the ground
        // through a cloud or a race ring: a burst of slipstream
        if (slipstream.pending) {
          slipstream.pending = false
          if (!s.hop) {
            s.boost = 1.2
            s.speed = Math.min(DIVE_SPEED, s.speed + 7)
            if (mode === "world") sound.whoosh()
          }
        }
        s.boost = Math.max(0, s.boost - dt)
        if (s.boost > 0) targetSpeed = Math.max(targetSpeed, MAX_SPEED + 8)
        // a sky highway: a gentle tailwind while you ride it (and some lift to keep you on it)
        if (tailwind.amount > 0 && !s.hop && !braking) targetSpeed = Math.max(targetSpeed, MAX_SPEED * 0.6) + tailwind.amount * 7
        if (s.hop) {
          s.spaceHeld = control.vertical > 0.05 ? s.spaceHeld + dt : 0
          if (s.spaceHeld > HOP_TO_FLIGHT) s.hop = false // still holding Space: it's flying now
          else targetSpeed = Math.max(0, control.forward) * WALK_SPEED * 1.5
        }

        // hold "up" against the ceiling for a loop-the-loop
        if (s.position.y >= MAX_Y - 0.05 && control.vertical > 0.5) {
          s.loopCharge += dt
          if (s.loopCharge > 0.35 && !s.trick) {
            s.trick = { type: "loop", t: 0 }
            s.climb = -5
            s.loopCharge = 0
          }
        } else {
          s.loopCharge = 0
        }

        // autopilot: line up, glide down a slope, and touch down on the near side of the island
        if (autopilot) {
          const island = islandById[autopilot]
          const [ix, top, iz] = island.position
          if (s.autopilotFor !== autopilot) {
            const away = new Vector3(s.position.x - ix, 0, s.position.z - iz)
            if (away.lengthSq() < 0.01) away.set(0, 0, 1)
            away.normalize().multiplyScalar(island.radius * 0.55)
            // swing round the island until the landing spot is clear of trees and props
            for (let i = 0; i < 24 && solidAt(ix + away.x, top + 1, iz + away.z, 1.4); i++) away.applyAxisAngle(UP, i % 2 ? -0.26 * (i + 1) : 0.26 * (i + 1))
            s.autopilotTarget.set(ix + away.x, top + FEET, iz + away.z)
            s.autopilotFor = autopilot
          }
          const toTarget = s.autopilotTarget.clone().sub(s.position)
          const horizontal = Math.hypot(toTarget.x, toTarget.z)
          const diff = wrapAngle(Math.atan2(-toTarget.x, -toTarget.z) - s.heading)
          turn = MathUtils.clamp(diff * 2, -1, 1)
          const groundY = s.autopilotTarget.y
          // far away: cruise high; closer in: follow a gentle glide slope to the grass
          const desiredY = horizontal > 34 ? Math.max(groundY + 10, Math.min(s.position.y, groundY + 22)) : groundY + Math.max(0, horizontal - 4) * 0.32
          targetClimb = MathUtils.clamp((desiredY - s.position.y) * 1.4, -CLIMB_RATE, CLIMB_RATE)
          // autopilot cruises faster than you can flap, so long trips stay short
          targetSpeed = MathUtils.lerp(APPROACH_SPEED, MAX_SPEED * 1.8, MathUtils.clamp((horizontal - 6) / 60, 0, 1)) * Math.max(0.55, Math.cos(diff))
        } else {
          s.autopilotFor = null
        }

        // slow birds turn tight, fast ones carve wide arcs
        s.heading += turn * TURN_RATE * MathUtils.lerp(1.35, 0.85, MathUtils.clamp(Math.abs(s.speed) / MAX_SPEED, 0, 1)) * dt
        // speeding up takes wingbeats; slowing down is drag (faster if you brake)
        const speedRate = targetSpeed > s.speed ? (diving ? 1.4 : 1.8) : braking ? 3.5 : autopilot ? 1.3 : GLIDE_DRAG
        s.speed = damp(s.speed, targetSpeed, speedRate, dt)
        // a hop is a ballistic arc; real flight is steered by your wingbeats
        s.climb = s.hop ? s.climb - GRAVITY * dt : damp(s.climb, targetClimb, 3, dt)
        s.position.x += -Math.sin(s.heading) * s.speed * dt
        s.position.z += -Math.cos(s.heading) * s.speed * dt
        s.position.y = Math.min(s.position.y + s.climb * dt, MAX_Y)

        // into the cloud sea: it soaks up your dive, then an updraft lifts you gently back out
        let notice: string | null = null
        const seaDepth = CLOUD_SEA_Y - 1 - s.position.y
        if (seaDepth > 0) {
          const lift = Math.min(CLIMB_RATE, -7 + seaDepth * 1.6)
          if (s.climb < lift) s.climb = damp(s.climb, lift, 3.5, dt)
          if (s.position.y < CLOUD_SEA_FLOOR) {
            s.position.y = CLOUD_SEA_FLOOR
            s.climb = Math.max(s.climb, 4)
          }
        }
        // skimming the tops leaves a wake of wisps
        const skim = s.position.y - CLOUD_SEA_Y
        if (mode === "world" && !reducedMotion && skim > -1.5 && skim < 3 && Math.abs(s.speed) > 8 && clock.elapsedTime > s.nextWisp) {
          s.nextWisp = clock.elapsedTime + 0.05
          emit("wisp", s.position.x + Math.sin(s.heading) * 0.8, CLOUD_SEA_Y + 0.4, s.position.z + Math.cos(s.heading) * 0.8, 2, 0.7)
        }

        // soft world boundary: the further out, the harder the pull home
        const radial = Math.hypot(s.position.x, s.position.z)
        if (radial > WORLD_RADIUS) {
          notice = "The wind turns you back toward the islands"
          // nudge the heading homeward too, so you're not fighting the wall
          if (!autopilot) s.heading += wrapAngle(Math.atan2(s.position.x, s.position.z) - s.heading) * (1 - Math.exp(-0.8 * dt))
          const pull = Math.min(1, (radial - WORLD_RADIUS) * 0.08)
          const scale = 1 - (pull * (radial - WORLD_RADIUS) * dt) / radial
          s.position.x *= scale
          s.position.z *= scale
          if (radial > WORLD_RADIUS + 20) {
            s.position.x *= (WORLD_RADIUS + 20) / radial
            s.position.z *= (WORLD_RADIUS + 20) / radial
          }
        }

        if (mode === "world" && notice !== s.notice) {
          s.notice = notice
          world.setNotice(notice)
        }

        // anything to stand on below? (grass, or the top of a stone, a sign, a tree...)
        const feet = s.position.y - FEET
        const below = surfaceAt(s.position.x, s.position.z, feet, 0.35 + Math.max(0, -s.climb) * dt)
        const under = below.island ? islandById[below.island] : null
        // touch down once you let go near it (holding W just skims along)
        if (under && feet <= below.y + 0.35 && control.vertical <= 0 && (control.forward <= 0.05 || s.hop) && s.climb <= 0.5) {
          s.position.y = below.y + FEET
          s.ground = below.y
          s.grounded = under.id
          if (mode === "world") {
            const impact = MathUtils.clamp(-s.climb / 8 + s.speed / 18, 0.1, 1)
            emit("dust", s.position.x, below.y + 0.05, s.position.z, Math.round((reducedMotion ? 2 : 4) + impact * (reducedMotion ? 4 : 10)), 0.6 + impact)
            sound.land(impact)
            motion.current.landAt = clock.elapsedTime
            motion.current.landImpact = impact
            // a hard landing: shake it off
            if (impact > 0.55 && !reducedMotion) motion.current.shakeAt = clock.elapsedTime + 0.45
          }
          s.hop = false
          s.climb = 0
          // a short skid on grass; perches (tree tops, stones, posts) hold you still
          s.speed = below.prop ? 0 : Math.min(s.speed, 3)
          s.trick = null
          if (autopilot === under.id) {
            s.autopilotFor = null
            world.setAutopilot(null)
            world.setNearby(under.id)
            if (reducedMotion) {
              s.speed = 0
              world.visit(under.id)
              return
            }
            s.arrival = { island: under.id, t: 0 }
            s.trick = { type: "spin", t: 0 }
          }
        } else {
          resolveIslands(s.position)
          resolveProps(s.position)
        }

        s.bank = damp(s.bank, turn * Math.min(1, Math.abs(s.speed) / 6) * 0.75, 4, dt)

        // coming in low and descending: flare to land (wings forward, tail fanned, legs out)
        const heightAbove = under ? feet - below.y : Infinity
        const approaching = !s.hop && s.climb < -0.4 && heightAbove < FLARE_HEIGHT * 1.4 && !diving && (control.forward <= 0.05 || autopilot !== null)
        motion.current.flare = !s.hop && s.climb < -0.4 && heightAbove < FLARE_HEIGHT
          ? 1 - heightAbove / FLARE_HEIGHT
          : braking ? 0.8 : 0
        // a real landing: braking wingbeats bleed off speed and soften the drop before the feet touch
        if (approaching) {
          if (s.speed > LANDING_SPEED) s.speed = damp(s.speed, LANDING_SPEED, 2.5, dt)
          if (s.climb < -3.5) s.climb = damp(s.climb, -3.5, 4, dt)
        }
        const landingFlaps = approaching && heightAbove < FLARE_HEIGHT
        motion.current.backflap = braking || landingFlaps ? 1 : 0
        s.pitch = damp(s.pitch, braking ? 0.45 : landingFlaps ? 0.3 : 0, 5, dt)
        motion.current.turn = turn

        // wings follow your input: beating while you fly or flap up, spread while you coast or sink
        s.hopFlap -= dt
        const flapping = s.hop
          ? s.hopFlap > 0
          : control.forward > 0.05 || control.vertical > 0.05 || braking || landingFlaps || (autopilot !== null && targetSpeed > s.speed + 1) || targetClimb > 1.5
        if (flapping && mode === "world") {
          const before = Math.floor(s.flapPhase / (Math.PI * 2))
          s.flapPhase += dt * (8 + motion.current.effort * 8)
          if (Math.floor(s.flapPhase / (Math.PI * 2)) !== before) {
            sound.flap(motion.current.effort)
            if (motion.current.effort > 0.8 && Math.random() < 0.08) emit("feather", s.position.x, s.position.y, s.position.z, 1, 0.6)
            // the downwash of a low wingbeat kicks up dust from the grass
            if ((landingFlaps || braking) && heightAbove < 1.8 && !reducedMotion) emit("dust", s.position.x, below.y + 0.05, s.position.z, 3, 0.8)
          }
        }
        motion.current.perched = false
        motion.current.glide = !flapping
        motion.current.effort = flapping
          ? braking || landingFlaps ? 0.85 : MathUtils.clamp(0.4 + Math.max(0, control.vertical) * 0.5 + Math.max(0, control.forward) * 0.3, 0, 1)
          : 0
      }

      // landed: happy spin, turn to face the visitor, then open the island
      if (s.arrival) {
        camOffset = Math.PI
        camYawRate = 2.2
        distance = 7
        height = 2
        ahead = 0
        s.arrival.t += dt
        if (s.arrival.t > ARRIVAL_TIME) {
          const island = s.arrival.island
          s.arrival = null
          s.idle = 0 // when the island closes, the camera eases back behind the bird
          world.visit(island)
          return
        }
      } else if (s.grounded) {
        // on foot: behind and a little above, so the bird frames the island instead of blocking it
        distance = 8
        height = 2.6
        ahead = 3
        lookHeight = 0.9
      }

      // what's it standing at? that's what Enter explores, and the bird turns its head to it
      const focus = s.grounded && !s.arrival && !racing ? findFocus(s.position.x, s.position.z, s.ground, s.grounded) : null
      if (focus && focus.stop !== undefined) {
        world.setFocus({ island: focus.island, index: focus.stop, label: focus.label ?? "" })
        // the head turns to whatever it's standing at (less so while walking past)
        const target = Math.atan2(-(focus.x - s.position.x), -(focus.z - s.position.z))
        const reach = Math.abs(s.speed) < 0.4 ? 1.1 : 0.6
        motion.current.look = MathUtils.clamp(wrapAngle(target - s.heading), -reach, reach)
      } else {
        world.setFocus(null)
      }
      const focusId = focus?.id ?? null
      if (focusId && focusId !== s.focusId) motion.current.peckAt = clock.elapsedTime // a curious peck
      s.focusId = focusId

      // standing about: the odd peck at the grass
      if (s.grounded && !focus && Math.abs(s.speed) < 0.1 && !s.arrival && !reducedMotion) {
        s.peckTimer -= dt
        if (s.peckTimer <= 0) {
          motion.current.peckAt = clock.elapsedTime
          s.peckTimer = 2.5 + Math.random() * 4
        }
      }

      // idle on the ground: after a few quiet seconds the camera drifts round to say hi
      const quiet = s.grounded !== null && !manual && !state.autopilot && !s.arrival && !s.trick
      s.idle = quiet ? s.idle + dt : 0
      if (s.idle > IDLE_DELAY && !reducedMotion) {
        camOffset = Math.PI + Math.sin((s.idle - IDLE_DELAY) * 0.3) * 0.5
        camYawRate = 0.9
        distance = 7.5
        height = 2.2
        ahead = 0
      }

      if (mode === "world" && (s.grounded || state.nearby) && !racing) {
        s.chirpTimer -= dt
        if (s.chirpTimer <= 0) {
          sound.chirp()
          s.chirpTimer = 5 + Math.random() * 8
        }
      }

      const nearby = s.arrival ? s.arrival.island : findNearby(s.position)
      if (nearby !== state.nearby) world.setNearby(nearby)
    }

    // ---------- tricks (visual only, the camera follows the flight path) ----------
    let trickPitch = 0
    let trickYaw = 0
    let trickRoll = 0
    let lift = 0
    if (s.trick) {
      s.trick.t += dt
      const p = Math.min(1, s.trick.t / trickDuration[s.trick.type])
      const e = easeInOut(p)
      const arc = Math.sin(Math.PI * p)
      switch (s.trick.type) {
        case "backflip": trickPitch = Math.PI * 2 * e; lift = arc * 1.2; break
        case "loop": trickPitch = Math.PI * 2 * e; lift = arc * 3; break
        case "roll-left": trickRoll = Math.PI * 2 * e; break
        case "roll-right": trickRoll = -Math.PI * 2 * e; break
        case "spin": trickYaw = Math.PI * 2 * e; lift = arc * 0.6; break
      }
      if (p >= 1) s.trick = null
    }

    birdPosition.copy(s.position)
    shadowFocus.copy(s.position)
    if (mode === "world") {
      flightInfo.speed = Math.abs(s.speed)
      flightInfo.heading = s.heading
      flightInfo.grounded = s.grounded !== null || phase !== "flying"
      flightInfo.active = phase === "flying"
      sound.update(flightInfo.speed, flightInfo.grounded)
    }
    if (bird.current) {
      bird.current.position.set(s.position.x, s.position.y + lift, s.position.z)
      bird.current.rotation.set(s.climb * 0.03 + s.pitch + trickPitch, s.heading + trickYaw, s.bank + trickRoll, "YXZ")
    }

    // the feather-hunt reward: a sparkle trail behind a golden bird in flight
    if (golden && mode === "world" && !reducedMotion && !s.grounded && phase === "flying" && Math.abs(s.speed) > 4 && clock.elapsedTime > s.nextSparkle) {
      s.nextSparkle = clock.elapsedTime + 0.07
      emit("spark", s.position.x + Math.sin(s.heading) * 0.9, s.position.y, s.position.z + Math.cos(s.heading) * 0.9, 1, 0.3)
    }

    // ---------- camera rig ----------
    s.camYaw += wrapAngle(s.heading + camOffset - s.camYaw) * (1 - Math.exp(-camYawRate * dt))
    s.camDistance = damp(s.camDistance, distance, 2.5, dt)
    s.camHeight = damp(s.camHeight, height, 2.5, dt)
    s.lookAhead = damp(s.lookAhead, ahead, 2.5, dt)
    s.lookHeight = damp(s.lookHeight, lookHeight, 2.5, dt)

    const { desiredCamera, desiredLook } = scratch.current
    desiredCamera.set(
      s.position.x + Math.sin(s.camYaw) * s.camDistance,
      s.position.y + s.camHeight,
      s.position.z + Math.cos(s.camYaw) * s.camDistance,
    )
    desiredLook.set(
      s.position.x - Math.sin(s.heading) * s.lookAhead,
      s.position.y + s.lookHeight,
      s.position.z - Math.cos(s.heading) * s.lookAhead,
    )
    if (!s.cameraReady) {
      s.camYaw = s.heading + camOffset
      desiredCamera.set(
        s.position.x + Math.sin(s.camYaw) * s.camDistance,
        s.position.y + s.camHeight,
        s.position.z + Math.cos(s.camYaw) * s.camDistance,
      )
      camera.position.copy(desiredCamera)
      s.lookAt.copy(desiredLook)
      s.cameraReady = true
    }
    // spring arm: anything solid between the bird and the camera pulls the camera in
    const pivot = scratch.current.pivot.set(s.position.x, s.position.y + 0.6, s.position.z)
    const fullArm = pivot.distanceTo(desiredCamera)
    const allowed = Math.max(MIN_ARM, clearFraction(pivot, desiredCamera, 0.45) * fullArm - 0.3)
    const pulledIn = allowed < s.arm
    s.arm = pulledIn ? allowed : damp(s.arm, allowed, 2.5, dt)
    if (s.arm < fullArm) desiredCamera.sub(pivot).multiplyScalar(s.arm / fullArm).add(pivot)
    // a little wider when you're really moving (not with reduced motion)
    // and a touch wider on foot, so more of the island fits round the bird
    const groundFov = s.grounded && !s.arrival ? 4 : 0
    setFov(camera as PerspectiveCamera, (reducedMotion ? BASE_FOV : BASE_FOV + Math.max(0, Math.abs(s.speed) - MAX_SPEED + 2) * 0.6) + groundFov, dt)
    camera.position.lerp(desiredCamera, 1 - Math.exp(-(pulledIn ? 30 : 8) * dt))
    // flat out: a faint buffeting (never with reduced motion)
    const buffet = reducedMotion || s.grounded ? 0 : Math.max(0, Math.abs(s.speed) - MAX_SPEED - 2) / (DIVE_SPEED - MAX_SPEED)
    if (buffet > 0) {
      const t = clock.elapsedTime
      camera.position.add(scratch.current.toCamera.set(Math.sin(t * 37) * 0.05 * buffet, Math.sin(t * 43 + 1.3) * 0.05 * buffet, 0))
    }
    s.lookAt.lerp(desiredLook, 1 - Math.exp(-6 * dt))
    camera.lookAt(s.lookAt)
    // behind the intro card: the slow fly-by round the islands instead of the stump close-up
    if (phase === "intro" && mode === "world" && !reducedMotion) {
      const u = (clock.elapsedTime / CINEMA_SECONDS) % 1
      cinemaCamera.getPointAt(u, camera.position)
      cinemaLook.getPointAt(u, s.lookAt)
      camera.lookAt(s.lookAt)
      shadowFocus.copy(s.lookAt)
    }
    // inside the cloud sea: a soft white-out (drawn as a DOM overlay)
    if (mode === "world") whiteout.amount = MathUtils.clamp((CLOUD_SEA_Y + 0.5 - camera.position.y) / 5, 0, 1)
  })

  return (
    <group ref={bird} position={PERCH.toArray()} rotation={[0, Math.PI, 0]} scale={BIRD_SCALE}>
      {/* in the classic-site preview the stump is empty: the bird is out on the page */}
      {mode === "world" && <Bird motion={motion} golden={golden} />}
    </group>
  )
}
