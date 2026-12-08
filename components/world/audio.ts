"use client"

import { useSyncExternalStore } from "react"

/**
 * Sound for the sky, synthesised with Web Audio (no files to download).
 * Off by default; the choice is remembered. Browsers only allow audio after a
 * click or key press, so `wake()` is called from those.
 */

const PREF_KEY = "sky-sound"

let enabled: boolean | null = null
let ctx: AudioContext | null = null
let master: GainNode | null = null
let windGain: GainNode | null = null
let windFilter: BiquadFilterNode | null = null
let noise: AudioBuffer | null = null
const listeners = new Set<() => void>()

function readPref() {
  if (enabled !== null) return enabled
  try { enabled = window.localStorage.getItem(PREF_KEY) === "on" } catch { enabled = false }
  return enabled
}

function setup() {
  if (ctx) return ctx
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextClass) return null
  ctx = new AudioContextClass()
  master = ctx.createGain()
  master.gain.value = 0.55
  master.connect(ctx.destination)

  // two seconds of white noise, reused by wind, wingbeats and thumps
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const wind = ctx.createBufferSource()
  wind.buffer = noise
  wind.loop = true
  windFilter = ctx.createBiquadFilter()
  windFilter.type = "bandpass"
  windFilter.frequency.value = 400
  windFilter.Q.value = 0.7
  windGain = ctx.createGain()
  windGain.gain.value = 0
  wind.connect(windFilter).connect(windGain).connect(master)
  wind.start()
  return ctx
}

/** A ready context only while sound is on and running. */
function live() {
  if (!readPref() || !ctx || ctx.state !== "running" || !master || !noise) return null
  return { ctx, master, noise }
}

function envelope(gain: GainNode, at: number, peak: number, attack: number, release: number) {
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + release)
}

function burst(filterType: BiquadFilterType, frequency: number, peak: number, release: number) {
  const a = live()
  if (!a) return
  const now = a.ctx.currentTime
  const source = a.ctx.createBufferSource()
  source.buffer = a.noise
  const filter = a.ctx.createBiquadFilter()
  filter.type = filterType
  filter.frequency.value = frequency
  const gain = a.ctx.createGain()
  envelope(gain, now, peak, 0.012, release)
  source.connect(filter).connect(gain).connect(a.master)
  source.start(now, Math.random() * 1.5)
  source.stop(now + release + 0.05)
}

function tone(frequency: number, at: number, peak: number, release: number, type: OscillatorType = "sine", slideTo?: number) {
  const a = live()
  if (!a) return
  const start = a.ctx.currentTime + at
  const osc = a.ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(frequency, start)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + release * 0.6)
  const gain = a.ctx.createGain()
  envelope(gain, start, peak, 0.008, release)
  osc.connect(gain).connect(a.master)
  osc.start(start)
  osc.stop(start + release + 0.05)
}

export const sound = {
  isOn: () => readPref(),
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
  setOn: (on: boolean) => {
    enabled = on
    try { window.localStorage.setItem(PREF_KEY, on ? "on" : "off") } catch { /* not remembered, still works */ }
    if (on) sound.wake()
    else void ctx?.suspend()
    listeners.forEach((listener) => listener())
  },
  /** Call from a click / key press: creates or resumes the audio context if sound is on. */
  wake: () => {
    if (!readPref()) return
    const context = setup()
    if (context && context.state !== "running") void context.resume()
  },
  /** Every frame: wind rises with airspeed. */
  update: (speed: number, grounded: boolean) => {
    if (!live() || !ctx || !windGain || !windFilter) return
    const k = grounded ? 0.05 : Math.min(1, speed / 26)
    windGain.gain.setTargetAtTime(0.02 + k * k * 0.42, ctx.currentTime, 0.2)
    windFilter.frequency.setTargetAtTime(260 + k * 900, ctx.currentTime, 0.3)
  },
  /** One wingbeat: a soft whoomp of air. */
  flap: (effort: number) => burst("lowpass", 700 + effort * 700, 0.18 + effort * 0.22, 0.13),
  /** Touchdown: a little thump plus a scuff. */
  land: (impact: number) => {
    tone(130, 0, 0.1 + impact * 0.25, 0.16, "sine", 60)
    burst("lowpass", 500, 0.08 + impact * 0.2, 0.12)
  },
  /** A short songbird phrase. */
  chirp: () => {
    const base = 2400 + Math.random() * 1400
    const notes = 2 + Math.floor(Math.random() * 3)
    for (let i = 0; i < notes; i++) {
      const f = base * (1 + (Math.random() - 0.3) * 0.25)
      tone(f, i * 0.11, 0.05, 0.08, "sine", f * (1.2 + Math.random() * 0.3))
    }
  },
  ding: (step: number) => {
    const f = 660 * 2 ** (Math.min(step, 12) / 24)
    tone(f, 0, 0.14, 0.35)
    tone(f * 1.5, 0.06, 0.1, 0.45)
  },
  beep: (go: boolean) => tone(go ? 880 : 440, 0, 0.15, go ? 0.45 : 0.18, "triangle"),
  bump: () => {
    tone(90, 0, 0.3, 0.25, "sine", 45)
    burst("lowpass", 350, 0.3, 0.2)
  },
  /** The torii bell: a bright strike with a long, shimmering ring. */
  bell: () => {
    tone(1318, 0, 0.09, 1.4)
    tone(1976, 0.005, 0.05, 1.0)
    tone(659, 0, 0.04, 1.6, "triangle")
  },
  /** Rushing air: a slipstream boost. */
  whoosh: () => burst("bandpass", 1400, 0.22, 0.45),
  /** A golden feather picked up. */
  pickup: () => [988, 1319, 1760].forEach((f, i) => tone(f, i * 0.07, 0.1, 0.3, "sine")),
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.12, 0.4, "triangle")),
}

export function useSoundOn() {
  return useSyncExternalStore(sound.subscribe, sound.isOn, () => false)
}
