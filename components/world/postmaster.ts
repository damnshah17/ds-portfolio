"use client"

import { useSyncExternalStore } from "react"

/**
 * Hand-off between the guestbook form (DOM) and the penguin postmaster (3D):
 * each note sent is a letter he carries over and pins to the postcard board.
 * Pinned notes live for this visit only (real notes are curated in data/comments.ts).
 */
export type Note = { name: string; emoji: string; message: string }

const listeners = new Set<() => void>()
let pinned: Note[] = []
const none: Note[] = []

export const postmaster = {
  /** Sent, not yet pinned: the penguin takes them one at a time. */
  queue: [] as Note[],
  deliver(note: Note) {
    postmaster.queue.push(note)
  },
  /** Called by the penguin as the card goes up (or straight away with reduced motion). */
  pin(note: Note) {
    pinned = [note, ...pinned].slice(0, 4)
    listeners.forEach((listener) => listener())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  },
}

/** Notes pinned to the board this visit, newest first. */
export function usePinnedNotes(): Note[] {
  return useSyncExternalStore(postmaster.subscribe, () => pinned, () => none)
}

/** The mailbox flag stays up until this clock time (s): the penguin just posted something. */
export const mailFlag = { until: 0 }
