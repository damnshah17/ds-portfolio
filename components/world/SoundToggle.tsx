"use client"

import { Volume2, VolumeX } from "lucide-react"

import { sound, useSoundOn } from "@/components/world/audio"

/** Sound is off until the visitor asks for it. */
export function SoundToggle() {
  const on = useSoundOn()
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      onClick={() => sound.setOn(!on)}
      className="world-glass pointer-events-auto grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-cream hover:text-deep"
    >
      {on ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
    </button>
  )
}
