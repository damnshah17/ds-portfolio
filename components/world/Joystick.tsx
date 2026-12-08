"use client"

import { useRef, useState, type PointerEvent } from "react"
import { ChevronDown, ChevronUp, Sparkles } from "lucide-react"

import { input, world, type Trick } from "@/components/world/store"

const touchTricks: Trick[] = ["backflip", "roll-left", "spin", "roll-right"]

const RADIUS = 46

/** Touch-only flight controls. Keyboard and destination buttons cover everyone else. */
export function TouchControls() {
  const base = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })

  function move(event: PointerEvent<HTMLDivElement>) {
    const rect = base.current?.getBoundingClientRect()
    if (!rect) return
    let x = event.clientX - (rect.left + rect.width / 2)
    let y = event.clientY - (rect.top + rect.height / 2)
    const length = Math.hypot(x, y)
    if (length > RADIUS) { x = (x / length) * RADIUS; y = (y / length) * RADIUS }
    setKnob({ x, y })
    input.joystick.x = x / RADIUS
    input.joystick.y = y / RADIUS
    if (world.getState().autopilot) world.setAutopilot(null)
  }

  function release() {
    setKnob({ x: 0, y: 0 })
    input.joystick.x = 0
    input.joystick.y = 0
  }

  function holdVertical(direction: number) {
    return {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        input.joystickVertical = direction
      },
      onPointerUp: () => { input.joystickVertical = 0 },
      onPointerCancel: () => { input.joystickVertical = 0 },
    }
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-44 hidden items-end justify-between px-5 pointer-coarse:flex">
      <div
        ref={base}
        className="pointer-events-auto relative grid h-32 w-32 touch-none place-items-center rounded-full border border-cream/40 bg-deep/30 backdrop-blur-sm"
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); move(event) }}
        onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event) }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <span
          className="h-14 w-14 rounded-full bg-lime shadow-lg"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>
      <div className="pointer-events-auto flex flex-col gap-3">
        <button
          type="button"
          tabIndex={-1}
          onClick={() => { input.trick = touchTricks[Math.floor(Math.random() * touchTricks.length)] }}
          aria-label="Do a trick"
          className="grid h-14 w-14 touch-none place-items-center rounded-full bg-gold text-deep shadow-lg"
        >
          <Sparkles size={24} />
        </button>
        <button type="button" tabIndex={-1} {...holdVertical(1)} aria-label="Flap up" className="grid h-14 w-14 touch-none place-items-center rounded-full bg-deep/60 text-cream backdrop-blur-sm">
          <ChevronUp size={26} />
        </button>
        <button type="button" tabIndex={-1} {...holdVertical(-1)} aria-label="Dive" className="grid h-14 w-14 touch-none place-items-center rounded-full bg-deep/60 text-cream backdrop-blur-sm">
          <ChevronDown size={26} />
        </button>
      </div>
    </div>
  )
}
