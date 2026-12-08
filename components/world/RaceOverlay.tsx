"use client"

import { useEffect, useState } from "react"
import { Flag, RotateCcw, Timer, X } from "lucide-react"

import { courseInfo, formatTime, PENALTY_SECONDS, race, rings, useRace } from "@/components/world/race"
import { world } from "@/components/world/store"
import { TouchControls } from "@/components/world/Joystick"
import { SettingsMenu } from "@/components/world/SettingsMenu"
import { GoldenBirdSetting } from "@/components/world/FeatherHunt"

/** Live race clock; ticks with the display, not React state elsewhere. */
function useClock(running: boolean, startedAt: number) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!running) return
    let frame = 0
    const loop = () => {
      setNow(performance.now())
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [running])
  return running ? Math.max(0, now - startedAt) : 0
}

function Countdown({ countdownAt }: { countdownAt: number }) {
  const [now, setNow] = useState(countdownAt)
  useEffect(() => {
    const id = window.setInterval(() => setNow(performance.now()), 100)
    return () => window.clearInterval(id)
  }, [])
  const left = Math.max(1, 3 - Math.floor((now - countdownAt) / 1000))
  return (
    <div className="absolute inset-0 grid place-items-center">
      <p key={left} className="world-fade-in font-serif text-[7rem] leading-none text-cream [text-shadow:0_4px_20px_rgba(6,43,32,0.55)]">{left}</p>
    </div>
  )
}

/** "+0.42" / "−0.42": how this split compares with your best run's. */
function Delta({ ms }: { ms: number }) {
  const ahead = ms < 0
  return (
    <span className={ahead ? "text-lime" : "text-pink"}>
      {ahead ? "−" : "+"}{(Math.abs(ms) / 1000).toFixed(2)}
    </span>
  )
}

/** Leg times for the finish card: how long each ring took, against your best run. */
function Splits({ splits, best }: { splits: number[]; best: number[] | null }) {
  const legs = splits.map((at, i) => at - (i ? splits[i - 1] : 0))
  const bestLegs = best?.map((at, i) => at - (i ? best[i - 1] : 0)) ?? null
  return (
    <ol aria-label="Split times" className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1 text-left text-xs tabular-nums sm:grid-cols-3">
      {legs.map((leg, i) => (
        <li key={i} className="flex justify-between gap-2">
          <span className="text-cream/70">{i === legs.length - 1 ? "Finish" : `Ring ${i + 1}`}</span>
          <span>
            {(leg / 1000).toFixed(2)}s
            {bestLegs?.[i] !== undefined && <> <Delta ms={leg - bestLegs[i]} /></>}
          </span>
        </li>
      ))}
    </ol>
  )
}

export function RaceOverlay() {
  const state = useRace((s) => s)
  const elapsed = useClock(state?.status === "running", state?.startedAt ?? 0)
  if (!state) return null
  const total = rings.length
  const penalty = state.hits * PENALTY_SECONDS * 1000

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 text-cream sm:p-6">
      <div className="flex flex-col gap-3">
      <header className="flex items-start justify-between gap-3">
        <div className="world-glass pointer-events-auto rounded-2xl px-4 py-3">
          <p className="flex items-center gap-2 font-serif text-xl leading-none tracking-tight sm:text-2xl">
            <Flag size={18} aria-hidden="true" className="text-pink" /> Sky Race
            <span className="font-sans text-sm text-lime">· {courseInfo(state.course).name}{state.reverse ? " (reverse)" : ""}</span>
          </p>
          <p className="mt-1 text-xs text-lime">Fly through the gold ring · dodge the rocks (+{PENALTY_SECONDS}s)</p>
        </div>
        <div className="flex items-center gap-2">
          <SettingsMenu extra={<GoldenBirdSetting />} />
          <button
            type="button"
            onClick={() => race.quit()}
            className="world-glass pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold hover:bg-cream hover:text-deep"
          >
            Quit <X size={16} aria-hidden="true" />
            <span className="hidden rounded-md border border-cream/30 px-1.5 text-xs pointer-fine:inline">Esc</span>
          </button>
        </div>
      </header>
      {/* up top, out of the way of the ring you're aiming at */}
      {state.status === "running" && (
        <div role="timer" aria-live="off" className="world-glass mx-auto flex items-center gap-4 rounded-full px-5 py-2.5 font-semibold tabular-nums">
          <span className="flex items-center gap-1.5"><Timer size={16} aria-hidden="true" />{formatTime(elapsed + penalty)}</span>
          <span className="text-lime">{state.next >= total - 1 ? "Finish: the pink gate" : `Ring ${state.next + 1} / ${total}`}</span>
          {state.hits > 0 && <span className="text-pink">+{state.hits * PENALTY_SECONDS}s</span>}
          {/* the last ring against the same ring on your best run */}
          {state.splits.length > 0 && state.bestSplits?.[state.splits.length - 1] !== undefined && (
            <span key={state.splits.length} className="world-fade-in text-sm">
              <Delta ms={state.splits[state.splits.length - 1] - state.bestSplits[state.splits.length - 1]} />
            </span>
          )}
        </div>
      )}
      {state.status === "running" && state.offTrack && (
        <p role="status" className="world-glass mx-auto rounded-full px-4 py-2 text-sm">Off the track: follow the gold arrow back to the beads</p>
      )}
      </div>

      {state.status === "countdown" && <Countdown countdownAt={state.countdownAt} />}

      {state.status === "running" && (
        <>
          <TouchControls />
          <p className="world-glass mx-auto hidden rounded-full px-4 py-1.5 text-center text-[13px] text-cream pointer-fine:block">
            W fly · A / D turn · Space up · Shift dive · the gold arrow points to the next ring
          </p>
        </>
      )}

      {state.status === "finished" && state.finishMs !== null && (
        <section aria-live="polite" className="world-glass world-fade-in pointer-events-auto mx-auto max-h-[calc(100dvh-9rem)] w-full max-w-md overflow-y-auto rounded-[1.5rem] p-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime">{state.newBest ? "New best time!" : "Finished"}</p>
          <p className="mt-2 font-serif text-5xl tabular-nums">{formatTime(state.finishMs)}</p>
          <p className="mt-2 text-sm text-cream/80">
            {state.hits > 0 ? `${state.hits} rock${state.hits > 1 ? "s" : ""} hit (+${state.hits * PENALTY_SECONDS}s)` : "Clean run, no rocks hit"}
            {state.best !== null && !state.newBest && <> · best {formatTime(state.best)}</>}
          </p>
          <Splits splits={state.splits} best={state.newBest ? null : state.bestSplits} />
          {state.newBest && <p className="mt-3 text-xs text-cream/75">Your ghost will race you next time.</p>}
          <div className="mt-5 flex justify-center gap-2">
            <button type="button" onClick={() => world.startRace()} className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-2 text-sm font-semibold text-deep hover:bg-cream">
              <RotateCcw size={15} aria-hidden="true" /> Race again
            </button>
            <button type="button" onClick={() => { race.quit(); world.pickRace() }} className="rounded-full border border-cream/30 px-4 py-2 text-sm font-semibold hover:bg-cream/10">
              Other course
            </button>
            <button type="button" onClick={() => race.quit()} className="rounded-full border border-cream/30 px-4 py-2 text-sm font-semibold hover:bg-cream/10">
              Back to exploring
            </button>
          </div>
        </section>
      )}
      {state.status !== "finished" && <span />}
    </div>
  )
}
