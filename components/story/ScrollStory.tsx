"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"

import { supportsWebGL, useReducedMotion } from "@/components/world/useReducedMotion"

const CompanionCanvas = dynamic(() => import("./CompanionCanvas").then((module) => module.CompanionCanvas), {
  ssr: false,
  loading: () => null,
})

/**
 * Loads the 3D companion bird once the page is idle. Until then (and for reduced
 * motion, no WebGL, or data-saver) the static bird drawings stay in place.
 */
export function Companion() {
  const reducedMotion = useReducedMotion()
  const [load, setLoad] = useState(false)

  useEffect(() => {
    const root = document.documentElement
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (reducedMotion || connection?.saveData || !supportsWebGL()) {
      // show the drawn stand-in bird instead of the 3D one
      root.dataset.companion = "static"
      return () => { delete root.dataset.companion }
    }
    const start = () => setLoad(true)
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 2500 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = setTimeout(start, 1200)
    return () => clearTimeout(timer)
  }, [reducedMotion])

  return load && !reducedMotion ? <CompanionCanvas /> : null
}
