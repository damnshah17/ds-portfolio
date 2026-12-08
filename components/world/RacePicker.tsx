"use client"

import { useEffect, useState } from "react"
import { Flag, Repeat, X } from "lucide-react"

import { COURSE_IDS, courseInfo, formatTime, race, type CourseId } from "@/components/world/race"
import { useWorld, world } from "@/components/world/store"

const flavour: Record<CourseId, string> = {
  classic: "bg-pink",
  underbelly: "bg-sky",
  skyhigh: "bg-gold",
  daily: "bg-lime",
}

/** Pick a course: opened by the HUD's Race button or by clicking the start gate. */
export function RacePicker() {
  const open = useWorld((state) => state.racePicker)
  const [reverse, setReverse] = useState(race.last.reverse)

  useEffect(() => {
    if (!open) return
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        world.pickRace(false)
      }
    }
    window.addEventListener("keydown", escape, true)
    return () => window.removeEventListener("keydown", escape, true)
  }, [open])

  if (!open) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-40 grid place-items-center p-4">
      <section role="dialog" aria-modal="false" aria-labelledby="race-picker-title" className="world-glass world-fade-in pointer-events-auto w-full max-w-md rounded-[1.5rem] p-5 text-cream">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-lime"><Flag size={13} aria-hidden="true" /> Sky Race</p>
            <h2 id="race-picker-title" className="mt-1 font-serif text-2xl leading-tight">Pick a course</h2>
          </div>
          <button type="button" onClick={() => world.pickRace(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full hover:bg-cream/15">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <ul className="mt-4 grid gap-2">
          {COURSE_IDS.map((id) => {
            const info = courseInfo(id)
            const backwards = id === "classic" && reverse
            const best = race.bestFor(id, backwards)
            return (
              <li key={id}>
                <button
                  type="button"
                  autoFocus={id === race.last.course}
                  onClick={() => world.startRace(id, backwards)}
                  className="group flex w-full items-center gap-3 rounded-2xl bg-cream/[0.07] px-3 py-2.5 text-left hover:bg-cream hover:text-deep"
                >
                  <span aria-hidden="true" className={`h-9 w-1.5 shrink-0 rounded-full ${flavour[id]}`} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold">{info.name}{backwards ? " (reverse)" : ""}</span>
                      <span className="shrink-0 text-xs tabular-nums text-lime group-hover:text-deep">{best ? `Best ${formatTime(best)}` : `${info.rings} rings`}</span>
                    </span>
                    <span className="block text-xs text-cream/70 group-hover:text-deep/75">{info.blurb}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-cream/85">
          <input type="checkbox" checked={reverse} onChange={(event) => setReverse(event.target.checked)} className="accent-lime" />
          <Repeat size={13} aria-hidden="true" /> Fly Classic in reverse
        </label>
        <p className="mt-2 text-xs text-cream/60">Every course starts and finishes at the pink gate, which turns gold for the finish. Each keeps its own best time and ghost.</p>
      </section>
    </div>
  )
}
