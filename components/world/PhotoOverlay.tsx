"use client"

import { useState } from "react"
import { Camera, Download, X } from "lucide-react"

import { world } from "@/components/world/store"
import { shutter } from "@/components/world/scene/PhotoMode"

/** Turns a frame of the sky into a postcard: the picture over a cream strip with your caption. */
function postcard(dataUrl: string, caption: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      const strip = Math.round(image.height * 0.15)
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height + strip
      const context = canvas.getContext("2d")
      if (!context) return reject(new Error("no 2d context"))
      context.fillStyle = "#f7f3e8"
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0)
      const margin = Math.round(strip * 0.35)
      context.fillStyle = "#0b2f23"
      context.textBaseline = "middle"
      context.font = `600 ${Math.round(strip * 0.34)}px Georgia, "Times New Roman", serif`
      context.fillText(caption || "Greetings from the sky islands", margin, image.height + strip / 2, canvas.width * 0.68)
      context.textAlign = "right"
      context.fillStyle = "#3f7d55"
      context.font = `${Math.round(strip * 0.2)}px system-ui, sans-serif`
      context.fillText("Daaman Shah · the sky islands", canvas.width - margin, image.height + strip / 2)
      resolve(canvas.toDataURL("image/png"))
    }
    image.onerror = () => reject(new Error("couldn't read the frame"))
    image.src = dataUrl
  })
}

/** Photo mode: everything else hides; drag to orbit, add a caption, save a postcard. */
export function PhotoOverlay() {
  const [caption, setCaption] = useState("Greetings from the sky islands")
  const [busy, setBusy] = useState(false)

  function take() {
    setBusy(true)
    shutter.request = async (frame) => {
      try {
        const url = await postcard(frame, caption.trim())
        const link = document.createElement("a")
        link.href = url
        link.download = "sky-postcard.png"
        link.click()
      } finally {
        setBusy(false)
      }
    }
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-4 text-cream sm:p-6">
      <p className="world-glass mx-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm">
        <Camera size={15} aria-hidden="true" className="text-lime" /> Photo mode · drag to look around, scroll to zoom
      </p>
      <form
        onSubmit={(event) => { event.preventDefault(); take() }}
        className="world-glass pointer-events-auto mx-auto flex w-full max-w-xl flex-col gap-2 rounded-[1.5rem] p-3 sm:flex-row sm:items-center"
      >
        <label className="sr-only" htmlFor="postcard-caption">Postcard caption</label>
        <input
          id="postcard-caption"
          value={caption}
          maxLength={60}
          onChange={(event) => setCaption(event.target.value)}
          className="min-w-0 flex-1 rounded-full border border-cream/25 bg-deep/40 px-4 py-2.5 text-sm text-cream outline-none placeholder:text-cream/50 focus:border-lime"
          placeholder="Write a caption"
        />
        <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 rounded-full bg-lime px-4 py-2.5 text-sm font-semibold text-deep hover:bg-cream disabled:opacity-60">
          <Download size={15} aria-hidden="true" /> {busy ? "Saving…" : "Save postcard"}
        </button>
        <button type="button" onClick={() => world.setPhoto(false)} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-cream/25 px-4 py-2.5 text-sm font-semibold hover:bg-cream/10">
          Done <X size={15} aria-hidden="true" /> <span className="hidden text-xs text-cream/70 pointer-fine:inline">Esc</span>
        </button>
      </form>
    </div>
  )
}
