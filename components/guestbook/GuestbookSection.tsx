import { guestbookComments, guestbookPrompts } from "@/components/data/comments"
import { GuestbookForm } from "@/components/guestbook/GuestbookForm"

/** Writing ideas, clearly labelled as ideas rather than dressed up as comments. */
function NoteIdeas() {
  return (
    <div className="clay rounded-[2rem] border border-lime/20 bg-forest/80 p-5 text-cream">
      <p className="text-xs font-black uppercase tracking-[0.22em] text-lime">Not sure what to write?</p>
      <ul className="mt-4 grid gap-2.5">
        {guestbookPrompts.map((prompt) => (
          <li key={prompt.id} className="flex items-start gap-3 rounded-2xl bg-cream/[0.06] px-3 py-2.5 text-sm leading-6">
            <span aria-hidden="true" className="text-lg leading-6">{prompt.emoji}</span>
            <span><strong className="font-semibold text-lime">{prompt.name}:</strong> {prompt.message}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Real notes from visitors, once there are some. */
function Wall() {
  if (guestbookComments.length === 0) return null
  return (
    <div className="mt-6">
      <p className="text-xs font-black uppercase tracking-[0.22em] text-lime">From the wall</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {guestbookComments.map((note) => (
          <li key={note.id} className="clay-light rounded-[1.5rem] bg-cream p-4 text-forest">
            <p className="font-serif text-xl leading-snug">“{note.message}”</p>
            <p className="mt-2 text-xs font-semibold text-moss"><span aria-hidden="true">{note.emoji} </span>{note.name}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function GuestbookSection() {
  return (
    <section
      id="guestbook"
      className="relative overflow-hidden bg-fern px-6 py-28 lg:px-10"
    >
      <div className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(circle_at_center,rgba(23,75,56,0.08),rgba(23,75,56,0.68)_74%)]" />

      <div className="relative z-10 mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_0.9fr] lg:items-start">
        <div className="flex h-full flex-col justify-center rounded-[2.25rem] bg-fern/45 p-2 backdrop-blur-[2px]">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-lime">
            04 / Guestbook<span data-perch="inline" aria-hidden="true" className="perch-spot" />
          </p>

          <h2 className="mt-5 max-w-4xl font-serif text-5xl leading-[0.95] tracking-[-0.05em] text-cream sm:text-7xl">
            Leave a note before you go.
          </h2>

          <p className="mt-8 max-w-xl text-lg leading-8 text-[#c6d2c7]">
            A small wall for quick notes, reactions, recommendations, and
            friendly chaos. For anything professional, jump to contact.
          </p>

          <div className="mt-8 max-w-xl">
            <NoteIdeas />
            <Wall />
          </div>
        </div>

        {/* sized to the form, and it follows you down the long left column */}
        <div className="lg:sticky lg:top-28">
          <GuestbookForm />
        </div>
      </div>
    </section>
  )
}