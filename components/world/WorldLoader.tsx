"use client"

import { useEffect, useSyncExternalStore } from "react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"

import { supportsWebGL } from "@/components/world/useReducedMotion"

/** Same gradient as the 3D sky dome, so the portal expansion blends straight in. */
export function SkyLoading() {
  return (
    <div role="status" className="sky-gradient fixed inset-0 grid place-items-center text-forest">
      <p className="animate-pulse font-serif text-2xl">Warming up the wings…</p>
    </div>
  )
}

export const loadWorld = () => import("@/components/world/World").then((module) => module.World)

const World = dynamic(loadWorld, { ssr: false, loading: SkyLoading })

let webglSupport: boolean | null = null
const noopSubscribe = () => () => {}

export function WorldLoader() {
  const router = useRouter()
  const webgl = useSyncExternalStore(
    noopSubscribe,
    () => (webglSupport ??= supportsWebGL()),
    () => null,
  )

  useEffect(() => {
    if (webgl === false) router.replace("/")
  }, [webgl, router])

  return webgl ? <World /> : <SkyLoading />
}
