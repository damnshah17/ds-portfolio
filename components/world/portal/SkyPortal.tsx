"use client"

import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion } from "motion/react"
import { ArrowUpRight } from "lucide-react"

import { Bird } from "@/components/story/Characters"
import { supportsWebGL, useReducedMotion } from "@/components/world/useReducedMotion"

const SKY_URL = "/sky?via=portal"
const loadWorld = () => import("@/components/world/World")

const SkyPreview = dynamic(() => import("@/components/world/portal/SkyPreview").then((module) => module.SkyPreview), {
  ssr: false,
  loading: () => null,
})

const FINE_POINTER = "(pointer: fine) and (min-width: 768px)"
function subscribeFinePointer(callback: () => void) {
  const query = window.matchMedia(FINE_POINTER)
  query.addEventListener("change", callback)
  return () => query.removeEventListener("change", callback)
}

let webglSupport: boolean | null = null

/** Still drawing for touch devices / reduced motion: the island and its empty stump. */
function Poster() {
  return (
    <svg aria-hidden="true" viewBox="0 0 160 110" className="absolute inset-x-2 bottom-1 mx-auto w-32">
      <path d="M10 40h140l-46 64-40 2Z" fill="#8c7b69" />
      <path d="m10 40 54 66-14-48Z" fill="#6e604f" opacity=".6" />
      <ellipse cx="80" cy="38" rx="72" ry="12" fill="#7fb86a" />
      <ellipse cx="80" cy="34" rx="68" ry="9" fill="#8cc07a" />
      <path d="M74 22h12v12H74Z" fill="#9a6b43" />
      <ellipse cx="80" cy="22" rx="6" ry="2" fill="#d9b98c" />
      <path d="M48 34V14m-8 6 16-2m-16 8 14 0" stroke="#9a6b43" strokeWidth="2.5" strokeLinecap="round" />
      <path d="m112 34-8-16-8 16Zm-2-8-6-12-6 12Z" fill="#3f7d55" />
    </svg>
  )
}

/**
 * The hero's doorway into the 3D world. The companion bird likes to perch on it;
 * clicking sends the bird diving in before the sky opens up.
 */
export function SkyPortal() {
  const router = useRouter()
  const card = useRef<HTMLAnchorElement>(null)
  const reducedMotion = useReducedMotion()
  const finePointer = useSyncExternalStore(subscribeFinePointer, () => window.matchMedia(FINE_POINTER).matches, () => false)
  const webgl = useSyncExternalStore(() => () => {}, () => (webglSupport ??= supportsWebGL()), () => false)
  const [inView, setInView] = useState(false)
  const [seen, setSeen] = useState(false)
  const [expandFrom, setExpandFrom] = useState<DOMRect | null>(null)
  const live = finePointer && webgl && !reducedMotion && seen

  useEffect(() => {
    const element = card.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.isIntersecting)
      if (entry.isIntersecting) setSeen(true)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!live) return
    router.prefetch("/sky")
    void loadWorld()
  }, [live, router])

  function warmUp() {
    router.prefetch("/sky")
    void loadWorld()
  }

  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!webgl || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (reducedMotion) { router.push(SKY_URL); return }
    const rect = event.currentTarget.getBoundingClientRect()
    const birdIsHere = document.documentElement.dataset.companion === "on"
    if (birdIsHere) {
      // the bird dives into the window first
      window.dispatchEvent(new CustomEvent("companion:dive", { detail: { x: rect.left + rect.width * 0.74, y: rect.top + rect.height * 0.55 } }))
    }
    window.setTimeout(() => setExpandFrom(rect), birdIsHere ? 750 : 0)
  }

  return (
    <div data-perch="edge" data-perch-home="" className="relative mb-5">
      {/* static stand-in until the 3D companion arrives */}
      <div aria-hidden="true" className="story-static-bird pointer-events-none absolute -top-[44px] right-10 w-[60px]"><Bird /></div>
      <Link
        ref={card}
        href={webgl ? SKY_URL : "/sky"}
        onClick={onClick}
        onPointerEnter={warmUp}
        onFocus={warmUp}
        onTouchStart={warmUp}
        className="clay sky-gradient group relative flex h-28 overflow-hidden rounded-[1.5rem] border border-cream/20"
      >
        <div className="absolute inset-y-0 right-0 w-[48%]">
          {live ? <SkyPreview active={inView && !expandFrom} /> : <Poster />}
        </div>
        <div className="relative z-10 flex w-[62%] flex-col justify-center bg-gradient-to-r from-deep/90 via-deep/70 to-transparent px-5 py-3 pr-8 text-cream">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime">Prefer to explore?</p>
          <p className="mt-1 font-serif text-2xl leading-none tracking-tight">Enter the sky</p>
          <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-lime">
            Fly between my islands <ArrowUpRight size={16} aria-hidden="true" className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </Link>

      {expandFrom && (
        <motion.div
          aria-hidden="true"
          className="sky-gradient fixed z-[100]"
          initial={{ top: expandFrom.top, left: expandFrom.left, width: expandFrom.width, height: expandFrom.height, borderRadius: 28 }}
          animate={{ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight, borderRadius: 0 }}
          transition={{ duration: 0.6, ease: [0.65, 0, 0.35, 1] }}
          onAnimationComplete={() => router.push(SKY_URL)}
        />
      )}
    </div>
  )
}
