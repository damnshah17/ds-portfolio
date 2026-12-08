"use client"

import { useEffect, useLayoutEffect, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Outlines } from "@react-three/drei"
import { useSunset } from "@/components/world/sunset"
import { BufferGeometry, BoxGeometry, Color, DoubleSide, Euler, Matrix4, MeshStandardMaterial, Object3D, Quaternion, Vector3, type InstancedMesh } from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"

import { islandDepth, islands, palette } from "@/components/world/islands"
import { layout } from "@/components/world/props"
import { birdPosition } from "@/components/world/scene/Flight"
import { outlineColor, seeded, vary } from "@/components/world/scene/lowpoly"

/**
 * The living layer of every island, instanced across the whole world: grass, flowers,
 * pebbles, trees, the roots and crystals hanging underneath, and the butterflies and
 * birds that circle overhead. A handful of draw calls for all of it.
 */

const wood = "#9a6b43"
const rockDark = "#6e604f"
const tuftColors = ["#5e9e5a", "#6fae62", "#4f8a4d", "#86c06f"]
const flowerColors = [palette.pink, palette.cream, palette.gold, "#f7d36b", palette.sky]

/* ---------- wind ---------- */

/** Wind clock shared by every swaying material (held still with reduced motion). */
const wind = { value: 0 }

/**
 * A material whose vertices sway in the wind, more towards the top. `base` and `height`
 * describe where the geometry's bottom is and how tall it is, in its own units.
 */
function windy(amplitude: number, base: number, height: number) {
  const material = new MeshStandardMaterial({ flatShading: true, roughness: 0.85, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = wind
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uWind;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 windRoot = instanceMatrix[3].xyz;
        #else
          vec3 windRoot = vec3(0.0);
        #endif
        float windBend = clamp((position.y - (${base.toFixed(3)})) / ${height.toFixed(3)}, 0.0, 1.0);
        windBend *= windBend;
        float gust = sin(uWind * 1.6 + windRoot.x * 0.35 + windRoot.z * 0.27) + 0.5 * sin(uWind * 3.1 + windRoot.z * 0.6);
        transformed.x += gust * ${amplitude.toFixed(3)} * windBend;
        transformed.z += cos(uWind * 1.3 + windRoot.x * 0.21) * ${(amplitude * 0.6).toFixed(3)} * windBend;`,
      )
  }
  material.customProgramCacheKey = () => `windy:${amplitude}:${base}:${height}`
  return material
}

const tuftMaterial = windy(0.09, -0.275, 0.55)
const canopyLow = windy(0.05, -0.9, 1.8)
const canopyHigh = windy(0.08, -0.7, 1.4)
const plain = new MeshStandardMaterial({ flatShading: true, roughness: 0.85, metalness: 0 })
const petals = new MeshStandardMaterial({ flatShading: true, roughness: 0.6, metalness: 0 })

/* ---------- grass, flowers, pebbles ---------- */

const scatter = (() => {
  const tufts: { x: number; y: number; z: number; s: number; r: number; color: Color }[] = []
  const flowers: { x: number; y: number; z: number; s: number; color: Color }[] = []
  const pebbles: { x: number; y: number; z: number; s: number; r: number; color: Color }[] = []
  for (const island of islands) {
    const [ix, iy, iz] = island.position
    const r = island.radius
    const random = seeded(Math.round(r * 31 + ix * 7))
    const point = (inner: number) => {
      const angle = random() * Math.PI * 2
      const distance = r * (inner + random() * (0.92 - inner))
      return { x: ix + Math.cos(angle) * distance, z: iz + Math.sin(angle) * distance }
    }
    for (let i = 0; i < Math.round(r * 6); i++) {
      const at = point(0.15)
      const size = 0.6 + random() * 0.9
      const color = vary(tuftColors[Math.floor(random() * tuftColors.length)], random)
      tufts.push({ ...at, y: iy + 0.25 * size, s: size, r: random() * Math.PI, color })
    }
    for (let i = 0; i < Math.round(r * 2.2); i++) {
      const at = point(0.3)
      const size = 0.7 + random() * 0.6
      flowers.push({ ...at, y: iy + 0.32 * size, s: size, color: vary(flowerColors[Math.floor(random() * flowerColors.length)], random, 0.6) })
    }
    const stones = seeded(Math.round(r * 13 + ix))
    for (let i = 0; i < 7; i++) {
      const angle = stones() * Math.PI * 2
      const distance = r * (0.7 + stones() * 0.22)
      const size = 0.35 + stones() * 0.5
      pebbles.push({ x: ix + Math.cos(angle) * distance, y: iy + size * 0.3, z: iz + Math.sin(angle) * distance, s: size, r: stones() * 6, color: vary(rockDark, stones, 1.4) })
    }
  }
  return { tufts, flowers, pebbles }
})()

export function Scatter() {
  const tufts = useRef<InstancedMesh>(null)
  const flowers = useRef<InstancedMesh>(null)
  const pebbles = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new Object3D()
    const fill = (mesh: InstancedMesh | null, list: { x: number; y: number; z: number; s: number; r?: number; color: Color }[]) => {
      if (!mesh) return
      list.forEach((item, i) => {
        dummy.position.set(item.x, item.y, item.z)
        dummy.rotation.set(0, item.r ?? 0, 0)
        dummy.scale.setScalar(item.s)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        mesh.setColorAt(i, item.color)
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    fill(tufts.current, scatter.tufts)
    fill(flowers.current, scatter.flowers)
    fill(pebbles.current, scatter.pebbles)
  }, [])

  return (
    <>
      <instancedMesh ref={tufts} args={[undefined, tuftMaterial, scatter.tufts.length]} castShadow receiveShadow>
        <coneGeometry args={[0.16, 0.55, 3]} />
      </instancedMesh>
      <instancedMesh ref={flowers} args={[undefined, petals, scatter.flowers.length]}>
        <icosahedronGeometry args={[0.13, 0]} />
      </instancedMesh>
      <instancedMesh ref={pebbles} args={[undefined, plain, scatter.pebbles.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <Outlines thickness={0.045} color={outlineColor} />
      </instancedMesh>
    </>
  )
}

/* ---------- trees ---------- */

/** Every tree on every island, in world space, each a slightly different green. */
const forest = (() => {
  const random = seeded(311)
  return islands.flatMap((island) =>
    layout[island.id].trees.map(([x, z, k]) => ({
      x: island.position[0] + x * island.decorScale,
      y: island.position[1],
      z: island.position[2] + z * island.decorScale,
      scale: k * island.decorScale,
      phase: x,
      colors: [vary(wood, random), vary("#3f7d55", random, 1.2), vary("#5e9e6a", random, 1.2)],
    })),
  )
})()
const treeParts = [
  // trunk, then two layers of canopy (y is measured from the sway pivot)
  { y: 0.6, sways: false, material: plain },
  { y: 0.9, sways: true, material: canopyLow },
  { y: 1.8, sways: true, material: canopyHigh },
]
const PIVOT = 0.9
const treeMatrix = { base: new Matrix4(), local: new Matrix4(), sway: new Matrix4(), out: new Matrix4(), euler: new Euler(), quat: new Quaternion(), pos: new Vector3(), size: new Vector3() }

/** Little spruces: three draw calls for every tree. Land on a top and it sways under the bird. */
export function Forest() {
  const meshes = useRef<(InstancedMesh | null)[]>([])
  const kicks = useRef<number[]>([])

  const place = (time: number) => {
    const m = treeMatrix
    forest.forEach((tree, i) => {
      m.base.compose(m.pos.set(tree.x, tree.y, tree.z), m.quat.identity(), m.size.setScalar(tree.scale))
      const kick = kicks.current[i] ?? 0
      m.euler.set(Math.cos(time * 7) * 0.03 * kick, 0, Math.sin(time * 9) * 0.05 * kick)
      m.sway.makeRotationFromEuler(m.euler)
      treeParts.forEach((part, p) => {
        const mesh = meshes.current[p]
        if (!mesh) return
        if (part.sways) m.local.makeTranslation(0, PIVOT, 0).multiply(m.sway).multiply(m.out.makeTranslation(0, part.y, 0))
        else m.local.makeTranslation(0, part.y, 0)
        mesh.setMatrixAt(i, m.out.multiplyMatrices(m.base, m.local))
      })
    })
    meshes.current.forEach((mesh) => { if (mesh) mesh.instanceMatrix.needsUpdate = true })
  }

  useLayoutEffect(() => {
    place(0)
    meshes.current.forEach((mesh, p) => {
      if (!mesh) return
      forest.forEach((tree, i) => mesh.setColorAt(i, tree.colors[p]))
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  })

  useFrame(({ clock }, delta) => {
    let swaying = false
    forest.forEach((tree, i) => {
      // the bird on (or brushing) the top sets it swaying
      const topY = tree.y + (PIVOT + 2.45) * tree.scale
      const d = Math.hypot(birdPosition.x - tree.x, (birdPosition.y - topY) * 0.6, birdPosition.z - tree.z)
      const k = d < 1.7 ? 1 : kicks.current[i] ?? 0
      kicks.current[i] = Math.max(0, k - delta * 0.9)
      if (kicks.current[i] > 0 || k > 0) swaying = true
    })
    // only rebuild the matrices while a tree is actually moving; the wind shader does the rest
    if (swaying) place(clock.elapsedTime)
  })

  return (
    <>
      {treeParts.map((part, p) => (
        <instancedMesh key={p} ref={(mesh) => { meshes.current[p] = mesh }} args={[undefined, part.material, forest.length]} castShadow>
          {p === 0 ? <cylinderGeometry args={[0.18, 0.26, 1.2, 5]} /> : p === 1 ? <coneGeometry args={[1.1, 1.8, 6]} /> : <coneGeometry args={[0.8, 1.4, 6]} />}
          {/* Outlines' own material has no wind in it, so a canopy's shell would stay put while it sways */}
          {!part.sways && <Outlines thickness={0.045} color={outlineColor} />}
        </instancedMesh>
      ))}
    </>
  )
}

/* ---------- under the islands: hanging roots and glowing crystals ---------- */

const underneath = (() => {
  const roots: Matrix4[] = []
  const crystals: { matrix: Matrix4; color: Color }[] = []
  const dummy = new Object3D()
  for (const island of islands) {
    const [ix, top, iz] = island.position
    const r = island.radius
    const coneHeight = islandDepth(island) - 2
    const random = seeded(Math.round(r * 53 + iz))
    for (let i = 0; i < 9; i++) {
      const angle = random() * Math.PI * 2
      const length = 1.6 + random() * 3.2
      const distance = r * (0.86 + random() * 0.06)
      dummy.position.set(ix + Math.cos(angle) * distance, top - 3 - length / 2, iz + Math.sin(angle) * distance)
      dummy.rotation.set(Math.PI + (random() - 0.5) * 0.3, random() * 6, (random() - 0.5) * 0.3)
      dummy.scale.set(0.7 + random() * 0.6, length, 0.7 + random() * 0.6)
      dummy.updateMatrix()
      roots.push(dummy.matrix.clone())
    }
    for (let i = 0; i < 6; i++) {
      const angle = random() * Math.PI * 2
      const f = 0.45 + random() * 0.35
      const radius = r * 0.94 * (1 - f) * 0.92
      const out = new Vector3(Math.cos(angle), 0, Math.sin(angle))
      dummy.position.set(ix + out.x * radius, top - 3 - f * coneHeight, iz + out.z * radius)
      // point outward and down, like they're growing out of the rock
      dummy.rotation.set(0, 0, 0)
      dummy.lookAt(dummy.position.clone().add(out).add(new Vector3(0, -1.4, 0)))
      dummy.rotateX(Math.PI / 2)
      const size = 0.8 + random() * 1.1
      dummy.scale.set(size * 0.55, size * 1.6, size * 0.55)
      dummy.updateMatrix()
      crystals.push({ matrix: dummy.matrix.clone(), color: vary(random() > 0.5 ? "#8fe3e0" : "#b7a6f2", random) })
    }
  }
  return { roots, crystals }
})()

const rootMaterial = new MeshStandardMaterial({ color: "#5b4632", flatShading: true, roughness: 1 })
const crystalMaterial = new MeshStandardMaterial({ flatShading: true, roughness: 0.3, emissive: "#9fe8f0", emissiveIntensity: 0.9 })

export function Underneath() {
  const roots = useRef<InstancedMesh>(null)
  const crystals = useRef<InstancedMesh>(null)
  // crystals glow brighter at sunset (one shared material)
  const dusk = useSunset()
  useEffect(() => {
    crystalMaterial.emissiveIntensity = dusk ? 2.2 : 0.9
  }, [dusk])
  useLayoutEffect(() => {
    const r = roots.current
    const c = crystals.current
    if (!r || !c) return
    underneath.roots.forEach((matrix, i) => r.setMatrixAt(i, matrix))
    underneath.crystals.forEach((crystal, i) => {
      c.setMatrixAt(i, crystal.matrix)
      c.setColorAt(i, crystal.color)
    })
    for (const mesh of [r, c]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [])
  return (
    <>
      <instancedMesh ref={roots} args={[undefined, rootMaterial, underneath.roots.length]}>
        <coneGeometry args={[0.14, 1, 4]} />
      </instancedMesh>
      <instancedMesh ref={crystals} args={[undefined, crystalMaterial, underneath.crystals.length]}>
        <octahedronGeometry args={[0.5, 0]} />
        <Outlines thickness={0.03} color={outlineColor} />
      </instancedMesh>
    </>
  )
}

/* ---------- wildlife: butterflies over the grass, birds wheeling high above ---------- */

const butterflyColors = [palette.pink, palette.gold, palette.cream, palette.sky]
const life = (() => {
  const random = seeded(77)
  const butterflies = islands.flatMap((island) =>
    Array.from({ length: 4 }, () => ({
      island,
      radius: island.radius * (0.3 + random() * 0.45),
      speed: (0.18 + random() * 0.2) * (random() > 0.5 ? 1 : -1),
      phase: random() * Math.PI * 2,
      height: 1 + random() * 1.6,
      color: vary(butterflyColors[Math.floor(random() * butterflyColors.length)], random, 0.5),
    })),
  )
  const birds = islands.flatMap((island) =>
    Array.from({ length: 3 }, () => ({
      island,
      radius: island.radius * (0.8 + random() * 0.6),
      speed: (0.1 + random() * 0.08) * (random() > 0.5 ? 1 : -1),
      phase: random() * Math.PI * 2,
      height: 11 + random() * 7,
    })),
  )
  return { butterflies, birds }
})()

/** A little "V" of a bird seen from afar: two thin wings meeting at the body. */
function vGeometry() {
  const wings = [-1, 1].map((side) => {
    const wing = new BoxGeometry(0.9, 0.05, 0.22)
    wing.translate(side * 0.45, 0, 0)
    wing.rotateZ(side * 0.35)
    return wing
  })
  const merged = mergeGeometries(wings) ?? new BufferGeometry()
  wings.forEach((wing) => wing.dispose())
  return merged
}

const butterflyMaterial = new MeshStandardMaterial({ flatShading: true, roughness: 0.7, side: DoubleSide })
const distantBird = new MeshStandardMaterial({ color: "#2d3b45", flatShading: true, roughness: 0.9 })

export function Wildlife() {
  const butterflies = useRef<InstancedMesh>(null)
  const birds = useRef<InstancedMesh>(null)
  const birdShape = useMemo(() => vGeometry(), [])
  const dummy = useMemo(() => new Object3D(), [])

  useLayoutEffect(() => {
    const mesh = butterflies.current
    if (!mesh) return
    life.butterflies.forEach((b, i) => mesh.setColorAt(i, b.color))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const b = butterflies.current
    const v = birds.current
    if (!b || !v) return
    life.butterflies.forEach((fly, i) => {
      const [ix, top, iz] = fly.island.position
      const a = fly.phase + t * fly.speed + Math.sin(t * 0.9 + fly.phase) * 0.3
      dummy.position.set(ix + Math.cos(a) * fly.radius, top + fly.height + Math.sin(t * 2.3 + fly.phase) * 0.35, iz + Math.sin(a) * fly.radius)
      // wings flat to the ground, clapping together and apart
      dummy.rotation.set(-Math.PI / 2 + 0.35, -a + (fly.speed > 0 ? 0 : Math.PI), 0, "YXZ")
      dummy.scale.set(0.15 + Math.abs(Math.sin(t * 14 + fly.phase)) * 0.85, 1, 1)
      dummy.updateMatrix()
      b.setMatrixAt(i, dummy.matrix)
    })
    life.birds.forEach((bird, i) => {
      const [ix, top, iz] = bird.island.position
      const a = bird.phase + t * bird.speed
      dummy.position.set(ix + Math.cos(a) * bird.radius, top + bird.height + Math.sin(t * 0.7 + bird.phase) * 1.2, iz + Math.sin(a) * bird.radius)
      dummy.rotation.set(0, -a + (bird.speed > 0 ? Math.PI : 0), 0)
      const flap = Math.sin(t * 6 + bird.phase)
      // flap in bursts, then glide
      dummy.scale.set(1.2, 1.2 + (Math.sin(t * 0.8 + bird.phase) > 0 ? flap * 2.2 : 0), 1.2)
      dummy.updateMatrix()
      v.setMatrixAt(i, dummy.matrix)
    })
    b.instanceMatrix.needsUpdate = true
    v.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={butterflies} args={[undefined, butterflyMaterial, life.butterflies.length]} frustumCulled={false}>
        <planeGeometry args={[0.55, 0.38]} />
      </instancedMesh>
      <instancedMesh ref={birds} args={[birdShape, distantBird, life.birds.length]} frustumCulled={false} />
    </>
  )
}

/** Advances the wind (still under reduced motion, so nothing sways). */
export function Wind({ calm }: { calm: boolean }) {
  useFrame((_, delta) => {
    if (!calm) wind.value += Math.min(delta, 0.05)
  })
  return null
}
