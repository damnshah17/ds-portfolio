"use client"

import Link from "next/link"
import { ArrowLeft, Feather } from "lucide-react"

import { world } from "@/components/world/store"
import { TourButton } from "@/components/world/TourDirector"

/** Shown over the live scene while the bird waits on its stump. */
export function IntroOverlay({ reducedMotion }: { reducedMotion: boolean }) {
  const primary = "inline-flex items-center justify-center gap-2 rounded-full bg-lime px-7 py-3.5 font-semibold text-deep shadow-lg transition hover:bg-cream"
  const secondary = "inline-flex items-center justify-center gap-2 rounded-full border border-cream/35 px-6 py-3.5 font-semibold text-cream transition hover:bg-cream/10"

  const enter = (
    <button type="button" autoFocus={!reducedMotion} onClick={() => world.setPhase("takeoff")} className={reducedMotion ? secondary : primary}>
      <Feather size={18} aria-hidden="true" /> Enter the sky
    </button>
  )
  const classic = (
    <Link href="/" className={reducedMotion ? primary : secondary}>
      <ArrowLeft size={18} aria-hidden="true" /> Classic site
    </Link>
  )

  return (
    <div className="world-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col justify-end p-4 text-cream sm:p-8">
      <section
        aria-labelledby="intro-title"
        className="world-glass pointer-events-auto mx-auto w-full max-w-xl rounded-[1.75rem] p-6 text-center sm:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-lime">Daaman Shah · Software Engineer</p>
        <h1 id="intro-title" className="mt-3 font-serif text-4xl leading-[0.95] tracking-[-0.04em] sm:text-5xl">
          Grab a bird. <span className="text-lime">Visit some islands.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[#e7eadf]">
          Every island holds a piece of my story: work, journey, side quests, and a post office run by a penguin.
        </p>
        <ul aria-label="Controls" className="mx-auto mt-4 hidden max-w-md flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs text-cream/90 pointer-fine:flex">
          <li><kbd className="world-kbd">W</kbd> fly / walk</li>
          <li><kbd className="world-kbd">A</kbd><kbd className="world-kbd">D</kbd> turn</li>
          <li><kbd className="world-kbd">Space</kbd> flap up</li>
          <li><kbd className="world-kbd">Shift</kbd> dive</li>
          <li><kbd className="world-kbd">Enter</kbd> look closer</li>
        </ul>
        <p className="mx-auto mt-3 hidden max-w-md text-xs text-cream/80 pointer-coarse:block">Drag the joystick to fly; tap an island name to fly there.</p>
        {reducedMotion && (
          <p className="mx-auto mt-4 max-w-md rounded-2xl border border-gold/40 bg-gold/10 p-3 text-sm leading-6">
            Your device asks for reduced motion. The classic site has the same content with a lot less flying.
          </p>
        )}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          {reducedMotion ? <>{classic}{enter}</> : <>{enter}{classic}</>}
        </div>
        <TourButton className="mx-auto mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-lime underline-offset-4 hover:underline" />
        <p className="mt-1 text-xs text-cream/70">No keyboard needed: the bird flies you round every island.</p>
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
          <Feather size={13} aria-hidden="true" /> Feather hunt: 8 golden feathers are hidden. Find them all for a golden bird.
        </p>
      </section>
    </div>
  )
}
