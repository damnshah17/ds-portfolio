"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { Settings, X } from "lucide-react"

import { quality, useQuality } from "@/components/world/quality"
import { sound, useSoundOn } from "@/components/world/audio"
import { sunset, useSunset } from "@/components/world/sunset"

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {hint && <p className="text-xs text-cream/65">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/** A two-way pill switch. */
function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (next: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex shrink-0 rounded-full bg-deep/50 p-0.5">
      {options.map(([option, text]) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={value === option}
          onClick={() => onChange(option)}
          className="rounded-full px-3 py-1 text-xs font-semibold aria-checked:bg-lime aria-checked:text-deep"
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/**
 * The cog in the HUD: sound, graphics and the other knobs most visitors never need,
 * so they stay out of the way. `extra` adds rows (e.g. unlocked rewards).
 */
export function SettingsMenu({ extra }: { extra?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const graphics = useQuality()
  const soundOn = useSoundOn()
  const dusk = useSunset()
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        setOpen(false)
      }
    }
    window.addEventListener("pointerdown", away)
    window.addEventListener("keydown", escape, true)
    return () => {
      window.removeEventListener("pointerdown", away)
      window.removeEventListener("keydown", escape, true)
    }
  }, [open])

  return (
    <div ref={root} className="pointer-events-auto relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Settings"
        title="Settings"
        onClick={() => setOpen((value) => !value)}
        className="world-glass grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-cream hover:text-deep aria-expanded:bg-cream aria-expanded:text-deep"
      >
        {open ? <X size={17} aria-hidden="true" /> : <Settings size={17} aria-hidden="true" />}
      </button>
      {open && (
        <div role="dialog" aria-label="Settings" className="world-glass world-fade-in absolute right-0 top-12 z-30 w-72 divide-y divide-cream/10 rounded-2xl px-4 py-2 text-cream">
          <Row label="Sound" hint="Wind, wings and the odd chirp">
            <Choice label="Sound" value={soundOn ? "on" : "off"} options={[["off", "Off"], ["on", "On"]]} onChange={(next) => sound.setOn(next === "on")} />
          </Row>
          <Row label="Graphics" hint={graphics === "high" ? "Soft shadows, glow, ambient occlusion" : "Lighter, for older laptops and phones"}>
            <Choice label="Graphics" value={graphics} options={[["low", "Low"], ["high", "High"]]} onChange={(next) => quality.set(next)} />
          </Row>
          <Row label="Time of day" hint={dusk ? "Lanterns and crystals glowing" : "Golden hour"}>
            <Choice label="Time of day" value={dusk ? "sunset" : "day"} options={[["day", "Day"], ["sunset", "Sunset"]]} onChange={(next) => sunset.set(next === "sunset")} />
          </Row>
          {extra}
        </div>
      )}
    </div>
  )
}

export { Row as SettingsRow, Choice as SettingsChoice }
