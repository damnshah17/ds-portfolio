/** A real note someone left (hand-picked from Formspree submissions). */
export type GuestbookComment = {
  id: number
  name: string
  message: string
  emoji: string
  position: "left" | "right" | "center"
}

/** Real notes for the wall. Add good submissions here. */
export const guestbookComments: GuestbookComment[] = []

/** Writing prompts shown next to the form; these are suggestions, not comments. */
export type GuestbookPrompt = { id: number; name: string; message: string; emoji: string }

export const guestbookPrompts: GuestbookPrompt[] = [
  {
    id: 1,
    name: "Leave a project note",
    message: "Tell me which project you clicked first, or which one needs more detail.",
    emoji: "🛠️",
  },
  {
    id: 2,
    name: "Send a side quest",
    message: "Dare me a sketch, suggest a book, or drop a cube challenge.",
    emoji: "🎲",
  },
  {
    id: 3,
    name: "Anime recommendation box",
    message: "Recommend an anime that deserves a spot on the watchlist.",
    emoji: "🍥",
  },
  {
    id: 4,
    name: "Tiny feedback corner",
    message: "Point out something confusing, broken, funny, or surprisingly good.",
    emoji: "💬",
  },
  {
    id: 5,
    name: "Career advice welcome",
    message: "Drop advice for projects, internships, AI engineering, or software roles.",
    emoji: "🧭",
  },
]