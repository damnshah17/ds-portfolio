"use client"

import { Outlines } from "@react-three/drei"
import { BufferAttribute, Color, MeshStandardMaterial, type BufferGeometry } from "three"

/** Deterministic 0..1 hash so shared vertices (seams, apexes) move together. */
function hash(x: number, y: number, z: number, seed: number) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453
  return s - Math.floor(s)
}

/** Nudges every vertex a little for a hand-made, faceted look. */
export function jitter<T extends BufferGeometry>(geometry: T, amount: number, seed = 1): T {
  const position = geometry.attributes.position
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    const kx = Math.round(x * 100)
    const ky = Math.round(y * 100)
    const kz = Math.round(z * 100)
    position.setXYZ(
      i,
      x + (hash(kx, ky, kz, seed) - 0.5) * amount,
      y + (hash(ky, kz, kx, seed + 1) - 0.5) * amount,
      z + (hash(kz, kx, ky, seed + 2) - 0.5) * amount,
    )
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Seeded PRNG for stable decoration layouts. */
export function seeded(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export const outlineColor = "#163626"

/** One shared material per colour: hundreds of props, a handful of materials. */
const shared = new Map<string, MeshStandardMaterial>()
export function flatMaterial(color: string) {
  let material = shared.get(color)
  if (!material) {
    material = new MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0 })
    shared.set(color, material)
  }
  return material
}

/**
 * Flat-shaded matte material used everywhere. With `outline`, the parent mesh
 * also gets an inked silhouette so shapes read clearly against the sky.
 * Without an emissive (nothing animates it), the material is shared by colour.
 */
export function Flat({ color, emissive, emissiveIntensity, outline = false }: { color: string; emissive?: string; emissiveIntensity?: number; outline?: boolean }) {
  return (
    <>
      {emissive === undefined ? (
        <primitive object={flatMaterial(color)} attach="material" />
      ) : (
        <meshStandardMaterial
          color={color}
          flatShading
          roughness={0.85}
          metalness={0}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity ?? 0}
        />
      )}
      {outline && <Outlines thickness={0.045} color={outlineColor} />}
    </>
  )
}

/** Paints a whole geometry one colour, so differently coloured parts can be merged into one mesh. */
export function paint<T extends BufferGeometry>(geometry: T, color: string): T {
  const c = new Color(color)
  const count = geometry.attributes.position.count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3)
  geometry.setAttribute("color", new BufferAttribute(colors, 3))
  return geometry
}

/** Shared by everything coloured per vertex. */
export const vertexColored = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0 })
/** Shared by instanced meshes that set a colour per instance. */
export const instanceColored = new MeshStandardMaterial({ flatShading: true, roughness: 0.85, metalness: 0 })

/** A colour nudged a little in hue, saturation and lightness, so repeated things don't all match. */
export function vary(color: string | Color, random: () => number, amount = 1) {
  return new Color(color).offsetHSL((random() - 0.5) * 0.03 * amount, (random() - 0.5) * 0.12 * amount, (random() - 0.5) * 0.1 * amount)
}
