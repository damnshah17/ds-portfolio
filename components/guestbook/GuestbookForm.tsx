"use client"

import { type FormEvent, useState } from "react"
import { Send } from "lucide-react"

import { sendToFormspree } from "@/lib/formspree"

const emojis = ["🔥", "💀", "🫡", "🤝", "⚡", "✨"]
const MAX_MESSAGE_LENGTH = 180

type GuestbookFormProps = {
  /** "card" on the classic site; "flat" when it sits inside another card (the /sky Post Office). */
  variant?: "card" | "flat"
  /** Called once a note has really gone through, with what was sent. */
  onSent?: (note: { name: string; emoji: string; message: string }) => void
}

export function GuestbookForm({ variant = "card", onSent }: GuestbookFormProps = {}) {
  const flat = variant === "flat"
  const [selectedEmoji, setSelectedEmoji] = useState("🔥")
  const [name, setName] = useState("")
  const [message, setMessage] = useState("")
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  )

  const displayName = name.trim() || "Anonymous visitor"
  const remainingCharacters = MAX_MESSAGE_LENGTH - message.length

  async function submitGuestbookNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedMessage = message.trim()
    if (!trimmedMessage) return

    setStatus("sending")

    const ok = await sendToFormspree({
      type: "Guestbook note",
      name: displayName,
      emoji: selectedEmoji,
      message: trimmedMessage,
      _subject: "New portfolio guestbook note",
    })
    if (!ok) {
      setStatus("error")
      return
    }

    setName("")
    setMessage("")
    setSelectedEmoji("🔥")
    setStatus("sent")
    onSent?.({ name: displayName, emoji: selectedEmoji, message: trimmedMessage })
  }

  return (
    <form
      data-perch="edge"
      onSubmit={submitGuestbookNote}
      className={
        flat
          ? "flex w-full flex-col"
          : "flex w-full flex-col rounded-[2rem] border border-cream/15 bg-deep/75 p-6 shadow-[0_25px_70px_rgba(0,0,0,0.18)] backdrop-blur-md sm:p-8"
      }
    >
      {!flat && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-lime">
            Leave a note
          </p>

          <h3 className="mt-4 font-serif text-4xl leading-none tracking-[-0.05em] text-cream">
            Sign the internet wall.
          </h3>

          <p className="mt-4 text-sm leading-6 text-sage">
            Leave a quick note, reaction, or recommendation. Use your name or stay
            anonymous.
          </p>
        </div>
      )}

      <div className={flat ? "space-y-2.5" : "mt-4 space-y-3"}>
        <input
          name="name"
          aria-label="Your name (optional)"
          type="text"
          value={name}
          onChange={(event) => {
            setName(event.target.value.slice(0, 40))
            if (status !== "idle") setStatus("idle")
          }}
          placeholder="Your name or be creative"
          maxLength={40}
          className="w-full rounded-2xl border border-cream/15 bg-pine px-4 py-3 text-sm text-cream outline-none placeholder:text-mist focus:border-lime"
        />

        <div>
          <textarea
            id="guestbook-message"
            name="message"
            aria-label="Guestbook message"
            value={message}
            onChange={(event) => {
              setMessage(event.target.value.slice(0, MAX_MESSAGE_LENGTH))
              if (status !== "idle") setStatus("idle")
            }}
            placeholder="Say something chaotic, kind, or suspiciously wise..."
            rows={flat ? 3 : 5}
            required
            maxLength={MAX_MESSAGE_LENGTH}
            className="w-full resize-none rounded-2xl border border-cream/15 bg-pine px-4 py-3 text-sm text-cream outline-none placeholder:text-mist focus:border-lime"
          />

          <div className={`${flat ? "mt-1" : "mt-2"} flex items-center justify-between text-xs text-mist`}>
            <span>{flat ? "Short and sweet." : "Short notes look better on the wall."}</span>
            <span>{remainingCharacters} left</span>
          </div>
        </div>

        <div>
          <p className={flat ? "sr-only" : "text-xs font-semibold uppercase tracking-[0.18em] text-mist"}>
            Pick a reaction
          </p>

          <div className={flat ? "flex justify-between gap-1" : "mt-3 flex flex-wrap gap-2"}>
            {emojis.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-pressed={selectedEmoji === emoji}
                onClick={() => {
                  setSelectedEmoji(emoji)
                  if (status !== "idle") setStatus("idle")
                }}
                aria-label={`Reaction ${emoji}`}
                className={`grid ${flat ? "h-9 w-9 text-lg" : "h-11 w-11 text-xl"} place-items-center rounded-full transition ${
                  selectedEmoji === emoji
                    ? "bg-lime text-forest"
                    : "bg-pine hover:bg-fern"
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-lime px-5 py-3 text-sm font-semibold text-forest transition hover:-translate-y-0.5 hover:bg-cream disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "sending" ? "Sending note..." : "Drop note"}
          <Send size={16} />
        </button>

        {status === "sent" ? (
          <p className="rounded-2xl bg-lime px-4 py-3 text-xs font-bold text-forest">
            Note dropped. The internet wall has been notified.
          </p>
        ) : null}

        {status === "error" ? (
          <p className="rounded-2xl bg-pink px-4 py-3 text-xs font-bold text-forest">
            Something broke. Very dramatic. Try sending it once more.
          </p>
        ) : null}
      </div>
    </form>
  )
}
