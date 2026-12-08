"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Camera, Flag, Navigation } from "lucide-react"

import { islandById, islands } from "@/components/world/islands"
import { useWorld, world } from "@/components/world/store"
import { TouchControls } from "@/components/world/Joystick"
import { SettingsMenu } from "@/components/world/SettingsMenu"
import { FeatherHunt, GoldenBirdSetting } from "@/components/world/FeatherHunt"
import { Compass } from "@/components/world/Compass"
import { TourButton } from "@/components/world/TourDirector"
import { useTour } from "@/components/world/tour"

export function Hud() {
  const nearby = useWorld((state) => state.nearby)
  const autopilot = useWorld((state) => state.autopilot)
  const focus = useWorld((state) => state.focus)
  const notice = useWorld((state) => state.notice)
  const touring = useTour((state) => state.active)
  const nearIsland = nearby ? islandById[nearby] : null
  const travelling = autopilot ? islandById[autopilot] : null

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 text-cream sm:p-6">
      <div className="flex flex-col gap-3">
      <header className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="world-glass pointer-events-auto min-w-0 shrink rounded-2xl px-3 py-2.5 sm:px-4 sm:py-3">
          <h1 className="whitespace-nowrap font-serif text-lg leading-none tracking-tight sm:text-2xl">Daaman Shah</h1>
          <p className="mt-1 hidden text-xs text-lime sm:block">Software engineer · flying between islands</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <SettingsMenu extra={<GoldenBirdSetting />} />
        <button
          type="button"
          onClick={() => world.setPhoto(true)}
          aria-label="Photo mode (P)"
          title="Photo mode (P)"
          className="world-glass pointer-events-auto hidden h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-cream hover:text-deep sm:grid"
        >
          <Camera size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => world.pickRace()}
          className="world-glass pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-semibold hover:bg-cream hover:text-deep sm:px-4"
        >
          <Flag size={15} aria-hidden="true" /> Race
        </button>
        <Link
          href="/"
          aria-label="Classic site"
          className="world-glass pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-semibold hover:bg-cream hover:text-deep sm:px-4"
        >
          <span aria-hidden="true" className="sm:hidden">Classic</span>
          <span aria-hidden="true" className="hidden sm:inline">Classic site</span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
        </div>
      </header>
      <div className="flex items-center justify-center gap-2">
        <Compass />
        <FeatherHunt />
      </div>
      </div>

      <TouchControls />

      <div className="flex flex-col items-center gap-3">
        <div role="status" aria-live="polite" className="min-h-12">
          {notice ? (
            <p className="world-glass rounded-full px-4 py-2.5 text-sm">{notice}</p>
          ) : touring ? null : travelling ? (
            <p className="world-glass rounded-full px-4 py-2.5 text-sm">
              Flying to <strong>{travelling.name}</strong>…
            </p>
          ) : focus ? (
            <button
              type="button"
              onClick={() => world.explore(focus.island, focus.index)}
              className="pointer-events-auto rounded-full bg-lime px-5 py-3 text-sm font-semibold text-deep shadow-lg hover:bg-cream"
            >
              {focus.label}
              <span className="ml-2 hidden rounded-md border border-deep/30 px-1.5 py-0.5 text-xs pointer-fine:inline">Enter</span>
            </button>
          ) : nearIsland ? (
            <button
              type="button"
              onClick={() => world.visit(nearIsland.id)}
              className="pointer-events-auto rounded-full bg-lime px-5 py-3 text-sm font-semibold text-deep shadow-lg hover:bg-cream"
            >
              Explore {nearIsland.name}<span className="hidden sm:inline">: {nearIsland.blurb}</span>
              <span className="ml-2 hidden rounded-md border border-deep/30 px-1.5 py-0.5 text-xs pointer-fine:inline">Enter</span>
            </button>
          ) : null}
        </div>

        <nav aria-label="Islands" className="world-glass pointer-events-auto max-w-full rounded-[1.25rem] p-1.5 sm:rounded-full">
          <ul className="flex flex-wrap justify-center gap-1">
            {islands.map((island) => (
              <li key={island.id}>
                <button
                  type="button"
                  onClick={() => (nearby === island.id ? world.visit(island.id) : world.setAutopilot(island.id))}
                  aria-current={autopilot === island.id ? "true" : undefined}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium hover:bg-white/15 aria-[current=true]:bg-cream aria-[current=true]:text-deep sm:px-4 sm:text-sm"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: island.accent }} aria-hidden="true" />
                  {island.name}
                </button>
              </li>
            ))}
            {!touring && (
              <li>
                <TourButton className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-cream hover:text-deep sm:px-4 sm:text-sm" />
              </li>
            )}
          </ul>
        </nav>

        <ControlsHint />
      </div>
    </div>
  )
}

/** The keyboard cheat line: there for the first minute, then it gets out of the way. */
function ControlsHint() {
  const [fresh, setFresh] = useState(true)
  useEffect(() => {
    const timer = window.setTimeout(() => setFresh(false), 60_000)
    return () => window.clearTimeout(timer)
  }, [])
  if (!fresh) return null
  return (
    <p className="world-glass world-fade-in hidden items-center gap-2 rounded-full px-4 py-1.5 text-[13px] text-cream pointer-fine:flex">
      <Navigation size={12} aria-hidden="true" />
      Air: W fly · S brake · Space flap up · Shift dive · let go to drift down · Ground: W / S walk · Space hop (hold to fly) · A / D turn · walk up to things, Enter to look · P photo
    </p>
  )
}
