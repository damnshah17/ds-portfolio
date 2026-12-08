"use client"

import { useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Outlines } from "@react-three/drei"
import type { Group } from "three"

const colors = {
  back: "#2f6b4f",
  body: "#4f8f62",
  chest: "#e1eec8",
  belly: "#fbf6e8",
  covert: "#3b7a58",
  secondary: "#2c6247",
  primary: "#24533d",
  tip: "#173a2c",
  beak: "#f2a541",
  beakLow: "#d4832f",
  /** pale feather tips and rump: a bright band that reads from behind */
  tipPale: "#eef3dc",
  rump: "#b9dc8c",
  bar: "#dfe99f",
  eye: "#0a1a13",
  /** the white of the eye: cream, so it reads against the green from any side */
  sclera: "#fbf5e2",
  leg: "#4a3d2e",
  blush: "#f3b3c4",
}

export type BirdMotion = {
  /** 0..1, how hard the bird is working. Drives flap speed and amplitude. */
  effort: number
  /** Sitting or standing: wings folded along the body, legs down. */
  perched: boolean
  /** Wings held open, riding the air instead of beating. */
  glide?: boolean
  /** Head yaw in radians (positive turns the head to the bird's left). */
  look?: number
  /** Clock time (s) a happy wiggle started; set it to make the bird do a little dance. */
  wiggleAt?: number
  /** 0..1 walking pace; legs step and the head bobs. */
  walk?: number
  /** Walk-cycle phase in radians, advanced by distance travelled so feet don't slide. */
  stride?: number
  /** 0..1 landing flare / air-brake: wings swept forward, tail fanned, legs reaching. */
  flare?: number
  /** 0..1 back-flapping: keeps beating with the wings swept forward (braking, hovering, backing up). */
  backflap?: number
  /** -1..1 turn input; the tail steers and fans into the turn. */
  turn?: number
  /** Clock time (s) of the last peck at the ground or at something curious. */
  peckAt?: number
  /** Clock time (s) of the last touchdown, and how hard it was (0..1): a squash on landing. */
  landAt?: number
  landImpact?: number
  /** Clock time (s) to do a full-body shake, fluffing the feathers back into place. */
  shakeAt?: number
}

const outline = "#163626"

function Mat({ color, gloss = false, glow = false }: { color: string; gloss?: boolean; glow?: boolean }) {
  return glow
    ? <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.55} flatShading roughness={0.3} metalness={0.35} />
    : <meshStandardMaterial color={color} flatShading roughness={gloss ? 0.25 : 0.8} metalness={0} />
}

/** The feather-hunt reward: wingtips, wing bars, tail tips and crest go gold. */
const gold = "#f4c64f"

const approach = (from: number, to: number, rate: number, dt: number) => from + (to - from) * Math.min(1, rate * dt)
const easeInOut = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2

/** Wing joints for one side: a shoulder (arm + inner feathers) and a wrist (hand + primaries). */
type WingRig = { shoulder: Group | null; wrist: Group | null; primaries: (Group | null)[] }
type WingPart = "shoulder" | "wrist" | number

function attach(rig: WingRig, part: WingPart, node: Group | null) {
  if (part === "shoulder") rig.shoulder = node
  else if (part === "wrist") rig.wrist = node
  else rig.primaries[part] = node
}

/**
 * One articulated wing. `side` is -1 for left, 1 for right; +x points out along the wing.
 * The shoulder raises/lowers and folds the whole wing; the wrist bends the hand back
 * on the upstroke; primaries fan open on the downstroke.
 */
function Wing({ side, bind, golden }: { side: 1 | -1; bind: (part: WingPart, node: Group | null) => void; golden: boolean }) {
  return (
    <group ref={(node) => bind("shoulder", node)} position={[side * 0.6, 0.22, -0.12]}>
      {/* inner wing: coverts plus a trailing row of secondaries */}
      <mesh castShadow position={[side * 0.45, 0, 0.08]} scale={[0.72, 0.14, 0.5]}>
        <icosahedronGeometry args={[0.75, 1]} />
        <Mat color={colors.covert} />
        <Outlines thickness={0.04} color={outline} />
      </mesh>
      {/* a pale wing bar across the coverts */}
      <mesh position={[side * 0.5, 0.08, 0.3]} rotation={[0, side * 0.08, 0]}>
        <boxGeometry args={[0.78, 0.03, 0.09]} />
        <Mat color={golden ? gold : colors.bar} glow={golden} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={i} castShadow position={[side * (0.28 + i * 0.36), -0.02, 0.42]} rotation={[0, side * 0.08, 0]}>
          <boxGeometry args={[0.34, 0.04, 0.42]} />
          <Mat color={colors.secondary} />
        </mesh>
      ))}
      {/* hand: bends at the wrist and carries the long flight feathers */}
      <group ref={(node) => bind("wrist", node)} position={[side * 0.88, 0, 0.04]}>
        <mesh castShadow position={[side * 0.16, 0, 0.04]} scale={[0.32, 0.1, 0.3]}>
          <icosahedronGeometry args={[0.75, 0]} />
          <Mat color={colors.covert} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} ref={(node) => bind(i, node)} position={[side * 0.08, -0.01 * i, 0.02 + i * 0.07]}>
            <mesh castShadow position={[side * 0.48, 0, 0]}>
              <boxGeometry args={[0.92 - i * 0.08, 0.04, 0.17]} />
              <Mat color={colors.primary} />
            </mesh>
            <mesh castShadow position={[side * (0.98 - i * 0.04), 0, 0]}>
              <boxGeometry args={[0.2, 0.035, 0.15]} />
              <Mat color={golden ? gold : colors.tip} glow={golden} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/**
 * The mascot, shared by the 3D world and the classic site's companion.
 * A low-poly songbird modelled facing -Z; feet rest at y ≈ -1.05.
 */
export function Bird({ motion, golden = false }: { motion: React.RefObject<BirdMotion>; golden?: boolean }) {
  const body = useRef<Group>(null)
  const head = useRef<Group>(null)
  const eyes = useRef<(Group | null)[]>([])
  const tail = useRef<Group>(null)
  const tailFeathers = useRef<(Group | null)[]>([])
  const legs = useRef<(Group | null)[]>([])
  const leftWing = useRef<WingRig>({ shoulder: null, wrist: null, primaries: [] })
  const rightWing = useRef<WingRig>({ shoulder: null, wrist: null, primaries: [] })
  // smoothed pose, so switching between flapping / gliding / folding never snaps
  const pose = useRef({ phase: 0, fold: 1, flare: 0, back: 0, look: 0, armZ: 0.15, armY: 1.35, wristY: 0.4, wristZ: 0, spread: 0.3, tailSpread: 0, tailYaw: 0, legTuck: 0, tipBend: 0 })

  useFrame(({ clock }, delta) => {
    const m = motion.current
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const p = pose.current
    const effort = m?.effort ?? 0
    const glide = m?.glide ?? false
    const perched = m?.perched ?? false
    const walk = m?.walk ?? 0
    const stride = m?.stride ?? 0
    const turn = m?.turn ?? 0

    p.fold = approach(p.fold, perched ? 1 : 0, 7, dt)
    p.flare = approach(p.flare, m?.flare ?? 0, 6, dt)
    p.back = approach(p.back, m?.backflap ?? 0, 6, dt)
    const f = p.fold
    const flare = p.flare * (1 - f)

    // ---------- wings ----------
    // A real wingbeat: a fast, powerful downstroke with the hand spread wide, then a slower
    // upstroke where the wrist bends and the feathers close to slip back through the air.
    let armZ: number
    let wristY: number
    let wristZ: number
    let spread: number
    if (!glide && !perched) {
      p.phase += dt * (8 + effort * 8)
      const u = (p.phase / (Math.PI * 2)) % 1
      const amp = 0.55 + effort * 0.45
      const up = 0.85 * amp + 0.1
      const down = -0.6 * amp
      const DOWNSTROKE = 0.42
      if (u < DOWNSTROKE) {
        const k = easeInOut(u / DOWNSTROKE)
        armZ = up + (down - up) * k
        wristY = 0.05
        wristZ = 0.12 * Math.sin(Math.PI * k) // the tip lags above the arm on the power stroke
        spread = 1
      } else {
        const k = easeInOut((u - DOWNSTROKE) / (1 - DOWNSTROKE))
        armZ = down + (up - down) * k
        const tuck = Math.sin(Math.PI * k)
        wristY = 0.85 * tuck
        wristZ = -0.35 * tuck // and trails below it on the way up
        spread = 1 - tuck * 0.65
      }
    } else {
      // gliding: arms out with a slight dihedral, the faintest flutter in the tips
      armZ = 0.12 + Math.sin(t * 6.5) * 0.015
      wristY = 0.08
      wristZ = -0.04
      spread = 0.85
    }
    // landing flare: wings raised and swept forward to brake. Back-flapping keeps the beat
    // going in that forward-swept position: strokes that push the air ahead, not behind
    const back = p.back * (1 - f)
    const hold = flare * (1 - back)
    armZ = armZ * (1 - hold) + 0.55 * hold + back * 0.12
    const sweepForward = 0.55 * Math.max(flare, back)
    // perched: the whole wing folds back along the body
    armZ = armZ * (1 - f) + 0.12 * f
    const armY = 1.32 * f - sweepForward
    wristY = wristY * (1 - f) + 1.1 * f
    spread = spread * (1 - f) + 0.15 * f

    // flapping tracks the cycle closely; mode changes ease in
    const rate = !glide && !perched ? 30 : 10
    p.armZ = approach(p.armZ, armZ, rate, dt)
    p.armY = approach(p.armY, armY, 10, dt)
    p.wristY = approach(p.wristY, wristY, rate, dt)
    p.wristZ = approach(p.wristZ, wristZ, rate, dt)
    p.spread = approach(p.spread, spread, rate, dt)

    // banking: the outer wingtip curls up, the inner one down
    p.tipBend = approach(p.tipBend, turn * 0.35 * (1 - f), 5, dt)

    for (const [rig, side] of [[leftWing.current, -1], [rightWing.current, 1]] as const) {
      if (rig.shoulder) {
        rig.shoulder.rotation.z = side * p.armZ
        rig.shoulder.rotation.y = -side * p.armY
      }
      if (rig.wrist) {
        rig.wrist.rotation.y = -side * p.wristY
        rig.wrist.rotation.z = side * p.wristZ + p.tipBend
      }
      rig.primaries.forEach((feather, i) => {
        if (feather) feather.rotation.y = -side * (0.04 + i * 0.2 * p.spread)
      })
    }

    // ---------- body ----------
    if (body.current) {
      const breathe = 1 + Math.sin(t * 2.2) * 0.012 * f
      // touchdown: squash down and spread out, then spring back
      const landAge = m?.landAt === undefined ? Infinity : t - m.landAt
      const squash = landAge < 0.4 ? Math.sin((Math.PI * landAge) / 0.4) * (1 - landAge / 0.4) * (m?.landImpact ?? 0.5) : 0
      // a hard landing earns a shake: feathers fluffed, a quick twist
      const shakeAge = m?.shakeAt === undefined ? Infinity : t - m.shakeAt
      const shaking = shakeAge >= 0 && shakeAge < 0.6 ? 1 - shakeAge / 0.6 : 0
      const fluff = 1 + shaking * 0.08
      const tall = 1 - squash * 0.3
      body.current.scale.set(breathe * (1 + squash * 0.2) * fluff, breathe * tall * fluff, (1 + squash * 0.12) * fluff)
      // rises a touch on each downstroke in flight; a gentle bob with each step when walking
      const flapLift = !glide && !perched ? Math.sin(p.phase) * 0.05 : 0
      const stepBob = Math.abs(Math.sin(stride)) * 0.05 * walk
      // keep the feet on the ground while squashed
      body.current.position.y = flapLift + stepBob - (1 - tall) * 1.05
      body.current.rotation.y = shaking ? Math.sin(shakeAge * 55) * 0.32 * shaking : 0
      const wiggleAge = m?.wiggleAt === undefined ? Infinity : t - m.wiggleAt
      if (wiggleAge < 1.1) {
        const strength = Math.min(1, (1.1 - wiggleAge) * 2)
        body.current.rotation.z = Math.sin(t * 22) * 0.16 * strength
        body.current.position.y += Math.abs(Math.sin(t * 11)) * 0.12 * strength
      } else {
        body.current.rotation.z = Math.sin(stride) * 0.04 * walk // weight shifts foot to foot
      }
    }

    // ---------- head ----------
    if (head.current) {
      const idle = f * (1 - walk)
      const glance = idle * (Math.sin(t * 0.7) * 0.35 + Math.sin(t * 1.9) * 0.12)
      p.look = approach(p.look, (m?.look ?? 0) + glance, 6, dt)
      head.current.rotation.y = p.look
      // a peck: a quick stab down and forward, then back up
      const peckAge = m?.peckAt === undefined ? Infinity : t - m.peckAt
      const peck = peckAge < 0.42 ? Math.sin((Math.PI * peckAge) / 0.42) : 0
      head.current.rotation.x = idle * Math.max(0, Math.sin(t * 0.45)) ** 8 * 0.25 * (1 - peck) + peck * 1.05 // occasional curious dip
      head.current.rotation.z = idle * Math.sin(t * 0.6) ** 3 * 0.28 * (1 - peck) // the classic head tilt
      // walking birds thrust the head forward, then hold it still while the body catches up
      head.current.position.z = -0.62 - Math.max(0, Math.sin(stride * 2)) * 0.09 * walk - peck * 0.14
      head.current.position.y = 0.35 - peck * 0.2
    }

    // ---------- tail: fans to brake, steers into turns ----------
    if (tail.current) {
      p.tailSpread = approach(p.tailSpread, Math.max(flare, Math.abs(turn) * 0.4 * (1 - f)), 6, dt)
      p.tailYaw = approach(p.tailYaw, -turn * 0.35 * (1 - f), 6, dt)
      const flick = f * Math.max(0, Math.sin(t * 1.3)) ** 16 * 0.35
      tail.current.rotation.x = -0.3 - flick + flare * 0.45
      tail.current.rotation.y = p.tailYaw
      tailFeathers.current.forEach((feather, i) => {
        if (feather) feather.rotation.y = (i - 2) * (0.2 + p.tailSpread * 0.2)
      })
    }

    // ---------- legs: tucked in flight, reaching out to land, stepping when walking ----------
    p.legTuck = approach(p.legTuck, perched ? 0 : flare > 0.2 ? 0.2 : 1, 8, dt)
    legs.current.forEach((leg, i) => {
      if (!leg) return
      const offset = i === 0 ? 0 : Math.PI
      const swing = Math.sin(stride + offset)
      leg.rotation.x = p.legTuck * 0.95 - flare * 0.7 + swing * 0.5 * walk
      leg.position.y = -0.62 + Math.max(0, swing) * 0.08 * walk
      leg.scale.y = 1 - p.legTuck * 0.7
    })

    // blink every few seconds (a quick double-blink now and then)
    const cycle = t % 4.3
    const blink = cycle < 0.12 || (Math.floor(t / 4.3) % 3 === 0 && cycle > 0.3 && cycle < 0.4)
    eyes.current.forEach((eye) => { if (eye) eye.scale.y = blink ? 0.12 : 1 })
  })

  return (
    <group ref={body}>
      {/* torso, back and underside */}
      <mesh castShadow rotation={[-0.15, 0, 0]} position={[0, -0.05, 0.1]} scale={[0.82, 0.84, 1.02]}>
        <icosahedronGeometry args={[1, 1]} />
        <Mat color={colors.body} />
        <Outlines thickness={0.04} color={outline} />
      </mesh>
      {/* pale rump just above the tail: the bright patch you see following it */}
      <mesh position={[0, 0.2, 0.86]} scale={[0.46, 0.22, 0.36]}>
        <icosahedronGeometry args={[1, 1]} />
        <Mat color={colors.rump} />
      </mesh>
      <mesh castShadow position={[0, 0.24, 0.28]} scale={[0.7, 0.45, 1.0]}>
        <icosahedronGeometry args={[0.95, 1]} />
        <Mat color={colors.back} />
      </mesh>
      <mesh position={[0, -0.2, -0.4]} scale={[0.72, 0.84, 0.78]}>
        <icosahedronGeometry args={[0.8, 1]} />
        <Mat color={colors.chest} />
      </mesh>
      <mesh position={[0, -0.52, -0.02]} scale={[0.58, 0.42, 0.78]}>
        <icosahedronGeometry args={[0.8, 1]} />
        <Mat color={colors.belly} />
      </mesh>

      {/* head on a neck pivot so it can look around */}
      <group ref={head} position={[0, 0.35, -0.62]}>
        <mesh castShadow position={[0, 0.26, -0.26]}>
          <icosahedronGeometry args={[0.64, 1]} />
          <Mat color={colors.body} />
          <Outlines thickness={0.035} color={outline} />
        </mesh>
        <mesh castShadow position={[0, 0.52, -0.2]} scale={[1, 0.55, 1.1]}>
          <icosahedronGeometry args={[0.58, 1]} />
          <Mat color={colors.back} />
        </mesh>
        {/* pale face patches */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.32, 0.14, -0.5]} scale={[0.7, 0.75, 0.6]}>
            <icosahedronGeometry args={[0.32, 0]} />
            <Mat color={colors.chest} />
          </mesh>
        ))}
        {/* a soft blush under each eye */}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.4, 0.12, -0.62]} scale={[1, 0.55, 0.45]}>
            <icosahedronGeometry args={[0.1, 1]} />
            <Mat color={colors.blush} />
          </mesh>
        ))}
        {/* swept-back crest */}
        {[-0.1, 0, 0.1].map((x, i) => (
          <mesh key={x} castShadow position={[x, 0.78 - i * 0.02, -0.12 + Math.abs(x) * 0.5]} rotation={[0.5 + Math.abs(x) * 2, 0, -x * 2.2]}>
            <coneGeometry args={[0.07, 0.5 - Math.abs(x) * 1.2, 4]} />
            <Mat color={golden ? gold : colors.back} glow={golden} />
          </mesh>
        ))}
        {/* eyes: set into the surface of the head, angled out to the sides and a little forward,
            so they read from the front, from the side and over the shoulder from behind */}
        {[-1, 1].map((side, i) => (
          <group key={side} ref={(eye) => { eyes.current[i] = eye }} position={[side * 0.42, 0.38, -0.64]} rotation={[0.18, -side * 0.85, 0]}>
            {/* cream eye */}
            <mesh scale={[1, 1.08, 0.5]}>
              <icosahedronGeometry args={[0.175, 1]} />
              <Mat color={colors.sclera} />
            </mesh>
            {/* dark pupil, looking slightly forward */}
            <mesh position={[side * 0.025, 0.01, -0.06]} scale={[1, 1.1, 0.55]}>
              <icosahedronGeometry args={[0.105, 1]} />
              <Mat color={colors.eye} gloss />
            </mesh>
            {/* tiny highlight */}
            <mesh position={[side * 0.05, 0.05, -0.12]}>
              <icosahedronGeometry args={[0.032, 0]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          </group>
        ))}
        {/* beak: slim upper and lower halves */}
        <mesh castShadow position={[0, 0.2, -1.03]} rotation={[-Math.PI / 2, Math.PI / 4, 0]}>
          <coneGeometry args={[0.15, 0.4, 4]} />
          <Mat color={colors.beak} />
          <Outlines thickness={0.02} color={outline} />
        </mesh>
        <mesh position={[0, 0.12, -0.98]} rotation={[-Math.PI / 2 - 0.15, Math.PI / 4, 0]}>
          <coneGeometry args={[0.1, 0.28, 4]} />
          <Mat color={colors.beakLow} />
        </mesh>
      </group>

      {/* articulated wings */}
      <Wing side={-1} bind={(part, node) => attach(leftWing.current, part, node)} golden={golden} />
      <Wing side={1} bind={(part, node) => attach(rightWing.current, part, node)} golden={golden} />

      {/* tail: a fan of five feathers with pale tips, that spreads to brake and steers */}
      <group ref={tail} position={[0, 0.08, 1.05]}>
        {[0, 1, 2, 3, 4].map((i) => {
          const length = 1.05 - Math.abs(i - 2) * 0.1
          return (
            <group key={i} ref={(node) => { tailFeathers.current[i] = node }} rotation={[0, (i - 2) * 0.2, 0]}>
              <mesh castShadow position={[0, 0, length / 2]}>
                <boxGeometry args={[0.2, 0.04, length]} />
                <Mat color={i === 2 ? colors.primary : i % 2 ? colors.covert : colors.secondary} />
              </mesh>
              <mesh position={[0, 0.005, length - 0.08]}>
                <boxGeometry args={[0.21, 0.042, 0.16]} />
                <Mat color={golden ? gold : colors.tipPale} glow={golden} />
              </mesh>
            </group>
          )
        })}
      </group>

      {/* legs on hip pivots */}
      {[-1, 1].map((side, i) => (
        <group key={side} ref={(node) => { legs.current[i] = node }} position={[side * 0.2, -0.62, 0.05]}>
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.032, 0.028, 0.42, 5]} />
            <Mat color={colors.leg} />
          </mesh>
          {[-0.35, 0, 0.35].map((angle) => (
            <mesh key={angle} position={[Math.sin(angle) * 0.08, -0.41, -Math.cos(angle) * 0.08]} rotation={[Math.PI / 2, 0, -angle]}>
              <cylinderGeometry args={[0.02, 0.015, 0.18, 4]} />
              <Mat color={colors.leg} />
            </mesh>
          ))}
          {/* a back toe for a proper perching grip */}
          <mesh position={[0, -0.41, 0.07]} rotation={[-Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.014, 0.12, 4]} />
            <Mat color={colors.leg} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
