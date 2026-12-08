"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Feather, Sparkles, X } from "lucide-react"

import { FEATHER_COUNT, featherSpots, goldenBird, useFeathers, useGoldenSwitch } from "@/components/world/feathers"
import { emit } from "@/components/world/fx"
import { sound } from "@/components/world/audio"
import { birdPosition } from "@/components/world/scene/Flight"
import { SettingsChoice, SettingsRow } from "@/components/world/SettingsMenu"

/** The riddles, one per feather, ticked off as they're found. */
function HuntList({ found, onClose }: { found: string[]; onClose: () => void }) {
  return (
    <div role="dialog" aria-label="Feather hunt" className="world-glass world-fade-in absolute left-1/2 top-12 z-30 w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl p-4 text-cream">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Feather hunt</p>
          <p className="mt-1 text-xs text-cream/75">Eight golden feathers are hidden round the sky. Find them all for a golden bird.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close the hunt list" className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-cream/15">
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <ol className="mt-3 grid gap-1.5">
        {featherSpots.map((spot) => {
          const got = found.includes(spot.id)
          return (
            <li key={spot.id} className={`flex items-start gap-2 rounded-xl px-2.5 py-1.5 text-sm leading-5 ${got ? "bg-gold/15" : "bg-cream/5"}`}>
              <span aria-hidden="true" className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${got ? "bg-gold text-deep" : "border border-cream/35"}`}>
                {got && <Check size={11} strokeWidth={3} />}
              </span>
              <span>
                <span className={got ? "text-cream/60 line-through decoration-gold/60" : ""}>{spot.hint}</span>
                {got && <span className="block text-xs text-gold">Found {spot.where}</span>}
                <span className="sr-only">{got ? " (found)" : " (not found yet)"}</span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

/** The moment the eighth feather lands: confetti, a fanfare and the golden bird. */
function Celebration({ onClose }: { onClose: () => void }) {
  const on = useGoldenSwitch()
  return (
    <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center p-4">
      <section role="dialog" aria-modal="false" aria-labelledby="hunt-done-title" className="world-glass world-fade-in pointer-events-auto w-full max-w-sm rounded-[1.5rem] p-6 text-center">
        <Sparkles size={28} aria-hidden="true" className="mx-auto text-gold" />
        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">All {FEATHER_COUNT} golden feathers</p>
        <h2 id="hunt-done-title" className="mt-2 font-serif text-3xl leading-tight">You earned a golden bird.</h2>
        <p className="mt-3 text-sm leading-6 text-cream/90">
          Gold wingtips and a sparkle trail, yours on every visit. Switch it off any time in Settings.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={() => goldenBird.set(!on)} className="rounded-full border border-cream/30 px-4 py-2 text-sm font-semibold hover:bg-cream/10">
            {on ? "Keep it green" : "Make it gold"}
          </button>
          <button type="button" autoFocus onClick={onClose} className="rounded-full bg-gold px-4 py-2 text-sm font-semibold text-deep hover:bg-cream">
            Fly golden
          </button>
        </div>
      </section>
    </div>
  )
}

/** "Feather hunt 3/8" in the HUD: opens the riddles; finding the last one celebrates. */
export function FeatherHunt() {
  const found = useFeathers()
  const complete = found.length >= FEATHER_COUNT
  const [open, setOpen] = useState(false)
  const [celebrating, setCelebrating] = useState(false)
  const seen = useRef(found.length)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // just picked up the last one
    if (complete && seen.current < FEATHER_COUNT) {
      setCelebrating(true)
      sound.fanfare()
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      emit("confetti", birdPosition.x, birdPosition.y + 1, birdPosition.z, calm ? 20 : 70, 2.5)
    }
    seen.current = found.length
  }, [complete, found.length])

  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener("pointerdown", away)
    return () => window.removeEventListener("pointerdown", away)
  }, [open])

  return (
    <div ref={root} className="pointer-events-auto relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        aria-label={`Feather hunt: ${found.length} of ${FEATHER_COUNT} found. Show the hints`}
        className={`world-glass inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold tabular-nums hover:bg-cream hover:text-deep ${complete ? "text-gold" : ""}`}
      >
        <Feather size={15} aria-hidden="true" className="text-gold" />
        <span className="hidden sm:inline">Feather hunt</span>
        {found.length}/{FEATHER_COUNT}
      </button>
      {open && <HuntList found={found} onClose={() => setOpen(false)} />}
      {celebrating && <Celebration onClose={() => setCelebrating(false)} />}
    </div>
  )
}

/** Settings row for the reward; only there once it's earned. */
export function GoldenBirdSetting() {
  const found = useFeathers()
  const on = useGoldenSwitch()
  if (found.length < FEATHER_COUNT) return null
  return (
    <SettingsRow label="Golden bird" hint="Your feather hunt reward">
      <SettingsChoice label="Golden bird" value={on ? "on" : "off"} options={[["off", "Off"], ["on", "On"]]} onChange={(next) => goldenBird.set(next === "on")} />
    </SettingsRow>
  )
}
