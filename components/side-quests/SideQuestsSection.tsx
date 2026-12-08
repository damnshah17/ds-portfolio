"use client"

import { SectionLink } from "@/components/navigation/SectionLink"

import { type CSSProperties, type FormEvent, useRef, useState, useSyncExternalStore } from "react"
import Image from "next/image"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { BatteryMedium, Check, Circle, Plus, Send, Signal, Wifi } from "lucide-react"

import {
  animePicks,
  hobbyPicks,
  karateMoments,
  shelfPicks,
  sideQuestItems,
  starterRecommendations,
  type AnimePick,
  type ShelfCategory,
  type ShelfPick,
  type SideQuestItem,
} from "@/components/data/sideQuests"
import { sendToFormspree } from "@/lib/formspree"

const accentStyles = {
  green: {
    card: "bg-forest text-cream",
    chip: "bg-lime text-forest",
    glow: "bg-lime/30",
  },
  cream: {
    card: "bg-cream text-forest",
    chip: "bg-forest text-cream",
    glow: "bg-cream/50",
  },
  gold: {
    card: "bg-gold text-forest",
    chip: "bg-forest text-cream",
    glow: "bg-gold/40",
  },
  pink: {
    card: "bg-pink text-forest",
    chip: "bg-forest text-cream",
    glow: "bg-pink/40",
  },
  archive: {
    card: "bg-[#d8cfbf] text-forest",
    chip: "bg-[#31473b] text-cream",
    glow: "bg-[#d8cfbf]/45",
  },
}

/** The prank: Legacy Tape skips the inspector and goes straight to the tape. */
const LEGACY_TAPE_URL = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"

/**
 * Organised chaos: the grid keeps cards from overlapping, then each one gets its own
 * small tilt (2-4deg either way) and a few px of nudge. Seeded by the card's id, so the
 * server and the browser agree (no hydration mismatch) and it never reshuffles.
 */
function scatterFor(id: string) {
  let hash = 2166136261
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619)
  const next = () => {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909)
    return ((hash ^= hash >>> 16) >>> 0) / 4294967296
  }
  const sign = next() < 0.5 ? -1 : 1
  return {
    rotate: Math.round(sign * (2 + next() * 2) * 10) / 10,
    x: Math.round((next() - 0.5) * 10),
    y: Math.round((next() - 0.5) * 10),
  }
}

function SideQuestCard({
  item,
  isSelected,
  onSelect,
  index,
}: {
  item: SideQuestItem
  isSelected: boolean
  onSelect: (item: SideQuestItem) => void
  index: number
}) {
  const accent = accentStyles[item.accent]
  const scatter = scatterFor(item.id)
  const className = `clay-light group relative block min-h-[140px] overflow-hidden rounded-[1.45rem] border p-5 text-left ${
    accent.card
  } ${
    isSelected
      ? "border-forest/35 ring-4 ring-forest/15"
      : "border-forest/10"
  }`
  const motionProps = {
    initial: { opacity: 0, x: scatter.x, y: scatter.y + 18, rotate: scatter.rotate },
    whileInView: { opacity: 1, x: scatter.x, y: scatter.y, rotate: scatter.rotate },
    viewport: { once: true },
    transition: { duration: 0.22, delay: index * 0.05 },
    // they straighten up when you reach for one
    whileHover: { y: scatter.y - 8, rotate: 0, scale: 1.025 },
  }
  const body = (
    <>
      <div
        className={`pointer-events-none absolute -right-12 -top-12 h-28 w-28 rounded-full blur-2xl ${accent.glow}`}
      />

      <div className="relative flex items-start justify-between gap-4">
        <div className="text-2xl">{item.emoji}</div>

        <span
          className={`rounded-full px-3 py-1 text-[11px] font-bold ${accent.chip}`}
        >
          {item.label}
        </span>
      </div>

      <h3 className="relative mt-4 font-serif text-[1.9rem] leading-none tracking-[-0.05em]">
        {item.title}
      </h3>

      <p className="relative mt-3 line-clamp-2 max-w-[92%] text-xs leading-5 opacity-80">
        {item.short}
      </p>

      <div className="absolute bottom-4 right-4 h-2.5 w-2.5 rounded-full bg-current opacity-25 transition group-hover:scale-[2.2]" />
    </>
  )

  // the tape is a real link: click (or Enter) goes straight to YouTube in a new tab
  if (item.type === "secret") {
    return (
      <motion.a
        {...motionProps}
        href={LEGACY_TAPE_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onSelect(item)}
        data-perch="edge"
        className={className}
      >
        {body}
      </motion.a>
    )
  }

  return (
    <motion.button
      {...motionProps}
      type="button"
      onClick={() => onSelect(item)}
      data-perch="edge"
      className={className}
    >
      {body}
    </motion.button>
  )
}

function HobbiesScreen() {
  const [activeHobby, setActiveHobby] = useState(0)
  const hobby = hobbyPicks[activeHobby]

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-[2rem] bg-cream p-5 text-forest">
        <div className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full bg-lime/70 blur-3xl" />

        <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-moss">
          My hobbies
        </p>

        <h4 className="relative mt-3 font-serif text-4xl leading-none tracking-[-0.05em]">
          Outside the build queue.
        </h4>
      </div>

      <div className="overflow-hidden rounded-[2rem] bg-forest p-5 text-cream">
        <AnimatePresence mode="wait">
          <motion.div
            key={hobby.title}
            initial={{ opacity: 0, y: 55, rotate: -3 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            exit={{ opacity: 0, y: -55, rotate: 3 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="min-h-[250px] rounded-[1.7rem] bg-lime p-6 text-forest"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="grid h-16 w-16 place-items-center rounded-3xl bg-forest text-4xl">
                {hobby.emoji}
              </div>

              <span className="rounded-full bg-forest px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-lime">
                {hobby.status}
              </span>
            </div>

            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-moss">
              {hobby.category}
            </p>

            <h5 className="mt-2 font-serif text-5xl leading-none tracking-[-0.05em]">
              {hobby.title}
            </h5>

            <p className="mt-5 text-sm font-semibold leading-7 text-[#254333]">
              {hobby.line}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {hobbyPicks.map((item, index) => (
          <button
            key={item.title}
            type="button"
            onClick={() => setActiveHobby(index)}
            className={`rounded-2xl border p-3 text-xl transition ${
              activeHobby === index
                ? "border-forest bg-forest text-lime"
                : "border-forest/10 bg-cream text-forest hover:bg-[#eef3d7]"
            }`}
            aria-label={`Show ${item.title}`}
          >
            {item.emoji}
          </button>
        ))}
      </div>
    </div>
  )
}

function AnimeCover({ anime }: { anime: AnimePick }) {
  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-[1.2rem] bg-forest shadow-[0_14px_30px_rgba(6,43,32,0.2)]">
      <div className="absolute inset-0 grid place-items-center text-4xl text-lime">
        🍥
      </div>

      {anime.image ? (
        <Image
          src={anime.image}
          alt=""
          fill
          sizes="(min-width: 1280px) 120px, 30vw"
          unoptimized={anime.image.endsWith(".jfif")}
          onError={(event) => {
            event.currentTarget.style.display = "none"
          }}
          className="object-cover"
        />
      ) : null}

      <div className="absolute inset-0 bg-gradient-to-t from-deep/85 via-deep/10 to-transparent" />

      <div className="absolute bottom-2 left-2 right-2">
        <p className="line-clamp-2 text-xs font-black leading-tight text-cream">
          {anime.title}
        </p>
      </div>

      <div
        className={`absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full ${
          anime.watched
            ? "bg-lime text-forest"
            : "bg-cream/85 text-forest/55"
        }`}
      >
        {anime.watched ? <Check size={15} /> : <Circle size={13} />}
      </div>
    </div>
  )
}

function AnimeScreen() {
  const watchedCount = animePicks.filter((anime) => anime.watched).length
  const progress = Math.round((watchedCount / animePicks.length) * 100)
  const featuredAnime =
    animePicks.find((anime) => anime.title === "One Piece") ?? animePicks[0]

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-[2rem] bg-forest p-5 text-cream">
        <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-lime/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-14 h-40 w-40 rounded-full bg-sky/20 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime">
              Anime watchlist
            </p>

            <h4 className="mt-3 font-serif text-4xl leading-none tracking-[-0.05em]">
              Poster wall.
            </h4>
          </div>

          <div className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-forest">
            {watchedCount}/{animePicks.length}
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-[112px_1fr] gap-4 overflow-hidden rounded-[1.5rem] border border-lime/15 bg-deep p-4">
          <AnimeCover anime={featuredAnime} />

          <div className="min-w-0 self-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-mist">
              featured bias
            </p>

            <p className="mt-2 text-2xl font-black leading-tight">
              {featuredAnime.title}
            </p>

            <div className="mt-4 h-2 overflow-hidden rounded-full bg-cream/10">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="h-full rounded-full bg-lime"
              />
            </div>

            <p className="mt-2 text-xs font-semibold text-[#c6d2c7]">
              {progress}% watched from this curated wall.
            </p>
          </div>
        </div>

        <SectionLink
          href="#side-quest-suggestions"
          className="relative mt-5 inline-flex items-center gap-2 rounded-full bg-lime px-4 py-2 text-xs font-bold text-forest transition hover:bg-cream"
        >
          <Plus size={14} />
          Suggest something new ↓
        </SectionLink>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {animePicks.map((anime, index) => (
          <motion.div
            key={anime.title}
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.18, delay: index * 0.01 }}
          >
            <AnimeCover anime={anime} />
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function ShelfImage({ item }: { item: ShelfPick }) {
  return (
    <div className="relative aspect-[2/3] overflow-hidden rounded-[1.4rem] bg-forest">
      <div className="absolute inset-0 grid place-items-center text-5xl">
        {item.emoji}
      </div>

      {item.image ? (
        <Image
          src={item.image}
          alt=""
          fill
          sizes="(min-width: 1280px) 220px, 45vw"
          unoptimized={item.image.endsWith(".jfif")}
          onError={(event) => {
            event.currentTarget.style.display = "none"
          }}
          className="object-contain p-2"
        />
      ) : null}

      <div className="absolute inset-0 bg-gradient-to-t from-forest/35 to-transparent" />
    </div>
  )
}

function DrawerShowcase({
  items,
  category,
  title,
  description,
}: {
  items: ShelfPick[]
  category: ShelfCategory
  title: string
  description: string
}) {
  const [activeItem, setActiveItem] = useState(0)

  const item = items[activeItem]

  return (
    <div className="overflow-hidden rounded-[2rem] bg-cream/80 p-4 text-forest">
      <div className="mb-4">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#9a4a6b]">
          {category}
        </p>

        <h5 className="mt-2 font-serif text-4xl leading-none tracking-[-0.05em]">
          {title}
        </h5>

        <p className="mt-3 text-sm font-semibold leading-6 text-[#315d47]">
          {description}
        </p>
      </div>

      <div className="relative overflow-hidden rounded-[1.8rem] bg-forest p-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={item.title}
            initial={{ opacity: 0, x: 90, rotate: 2 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: -90, rotate: -2 }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            className="rounded-[1.5rem] bg-cream p-3 text-forest"
          >
            <ShelfImage item={item} />

            <div className="mt-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#9a4a6b]">
                  {item.status}
                </p>

                <h6 className="mt-1 font-serif text-3xl leading-none tracking-[-0.05em]">
                  {item.title}
                </h6>
              </div>

              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-pink text-xl">
                {item.emoji}
              </div>
            </div>

            <p className="mt-3 text-sm font-semibold leading-6 text-[#315d47]">
              {item.line}
            </p>
          </motion.div>
        </AnimatePresence>

        <div className="mt-4 flex justify-center gap-2">
          {items.map((drawerItem, index) => (
            <button
              key={drawerItem.title}
              type="button"
              onClick={() => setActiveItem(index)}
              aria-label={`Show ${drawerItem.title}`}
              className={`h-2 rounded-full transition ${
                activeItem === index
                  ? "w-8 bg-pink"
                  : "w-2 bg-cream/45"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

function CubeList({ items }: { items: ShelfPick[] }) {
  return (
    <div className="rounded-[2rem] bg-cream/80 p-4 text-forest">
      <div className="mb-4">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-[#9a4a6b]">
          Cubes
        </p>

        <h5 className="mt-2 font-serif text-4xl leading-none tracking-[-0.05em]">
          Cube corner.
        </h5>

        <p className="mt-3 text-sm font-semibold leading-6 text-[#315d47]">
          Just a tiny list of cubes I can solve.
        </p>
      </div>

      <div className="grid gap-2">
        {items.map((item, index) => (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, x: 16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.18, delay: index * 0.04 }}
            className="flex items-center gap-3 rounded-[1.25rem] border border-forest/10 bg-cream p-3 text-forest shadow-[0_10px_24px_rgba(6,43,32,0.06)]"
          >
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-pink text-2xl">
              {item.emoji}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-black">{item.title}</p>

              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9a4a6b]">
                {item.status}
              </p>

              <p className="mt-2 text-xs font-semibold leading-5 text-[#315d47]">
                {item.line}
              </p>
            </div>

            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-forest text-lime">
              <Check size={15} />
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

function ShelfScreen() {
  const books = shelfPicks.filter((item) => item.category === "Books")
  const sketches = shelfPicks.filter((item) => item.category === "Sketches")
  const cubes = shelfPicks.filter((item) => item.category === "Cubes")

  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-[2rem] bg-pink p-5 text-forest">
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-cream/45 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-44 w-44 rounded-full bg-forest/10 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em]">
              Shelf stream
            </p>

            <h4 className="mt-4 font-serif text-5xl leading-none tracking-[-0.05em]">
              Tiny offline archive.
            </h4>
          </div>

          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-forest text-3xl">
            🗂️
          </div>
        </div>

        <p className="relative mt-5 text-sm font-semibold leading-7 text-[#254333]">
          Books I read, sketches I made, and cubes I can solve, small things
          that belong somewhere outside the resume.
        </p>

        <div className="relative mt-5 grid grid-cols-3 gap-2">
          {(["Books", "Sketches", "Cubes"] as ShelfCategory[]).map(
            (category) => (
              <div
                key={category}
                className="rounded-2xl bg-cream/85 px-3 py-3 text-center shadow-[0_10px_24px_rgba(6,43,32,0.08)]"
              >
                <p className="text-lg font-black">
                  {
                    shelfPicks.filter((item) => item.category === category)
                      .length
                  }
                </p>

                <p className="mt-1 text-[10px] font-black uppercase tracking-[0.12em] text-[#9a4a6b]">
                  {category}
                </p>
              </div>
            ),
          )}
        </div>
      </div>

      <DrawerShowcase
        category="Books"
        items={books}
        title="Book drawers."
        description="Three book drawers: finished reads and the current reading boss fight."
      />

      <DrawerShowcase
        category="Sketches"
        items={sketches}
        title="Sketch drawers."
        description="Two sketch drawers, rotating sideways like a small visual archive."
      />

      <CubeList items={cubes} />

      <div className="rounded-[2rem] bg-forest p-5 text-cream">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-lime">
          Next dare
        </p>

        <h4 className="mt-3 font-serif text-4xl leading-none tracking-[-0.05em]">
          Send me a side quest.
        </h4>

        <p className="mt-4 text-sm font-semibold leading-7 text-[#c6d2c7]">
          Dare me a sketch, suggest a book, throw a cube challenge, recommend an
          anime, or drop a random hobby that sounds mildly unreasonable.
        </p>

        <SectionLink
          href="#side-quest-suggestions"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-lime px-4 py-2 text-xs font-bold text-forest transition hover:bg-cream"
        >
          <Plus size={14} />
          Go to suggestions
        </SectionLink>
      </div>
    </div>
  )
}

function KarateScreen() {
  return (
    <div className="space-y-4">
      <div className="relative overflow-hidden rounded-[2rem] bg-gold p-5 text-forest">
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-cream/45 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-44 w-44 rounded-full bg-forest/10 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-[#5c3c13]">
              Training log
            </p>

            <h4 className="mt-4 font-serif text-5xl leading-none tracking-[-0.05em]">
              13+ years, one black belt, many repetitions.
            </h4>
          </div>

          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-forest text-3xl">
            🥋
          </div>
        </div>

        <p className="relative mt-5 text-sm font-semibold leading-7 text-[#254333]">
          A journey through the part of my life that taught me discipline,
          patience, leadership, and showing up consistently.
        </p>
      </div>

      <div className="relative overflow-hidden rounded-[2rem] bg-cream p-5 text-forest">
        <div className="pointer-events-none absolute -right-20 top-20 h-44 w-44 rounded-full bg-lime/55 blur-3xl" />

        <div className="relative mb-5">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-moss">
            Journey path
          </p>

          <h5 className="mt-2 font-serif text-4xl leading-none tracking-[-0.05em]">
            From student to mentor.
          </h5>
        </div>

        <div className="relative">
          <div className="absolute bottom-4 left-[1.05rem] top-4 w-px bg-forest/15" />

          <div className="space-y-3">
            {karateMoments.map((moment, index) => (
              <motion.div
                key={moment.title}
                initial={{ opacity: 0, x: 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.2, delay: index * 0.04 }}
                className="relative pl-10"
              >
                <div className="absolute left-0 top-3 grid h-9 w-9 place-items-center rounded-full border-4 border-cream bg-forest text-[11px] font-black text-lime">
                  {moment.mediaLabel}
                </div>

                <div className="rounded-[1.45rem] border border-forest/10 bg-[#e8ecdd] p-4 shadow-[0_10px_24px_rgba(6,43,32,0.06)]">
                  <div className="flex items-start justify-between gap-3">
                    <h6 className="font-serif text-2xl leading-none tracking-[-0.04em]">
                      {moment.title}
                    </h6>

                    <span className="shrink-0 rounded-full bg-lime px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.1em] text-forest">
                      {moment.mediaHint}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-6 text-[#315d47]">
                    {moment.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

function LegacyScreen() {
  return (
    <div className="grid min-h-[340px] place-items-center rounded-[2rem] border border-[#7dff9a]/20 bg-black/40 p-7 text-center font-mono text-[#c9ffd3]">
      <div>
        <p className="text-5xl">📼</p>

        <h4 className="mt-6 text-3xl font-bold uppercase leading-tight tracking-tight text-[#7dff9a] [text-shadow:0_0_8px_rgba(125,255,154,0.6)]">
          lol. You got archived.
        </h4>

        <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-[#c9ffd3]/80">
          If you came back from the tape, be honest. The archive got you.
        </p>

        <SectionLink
          href="#guestbook"
          focusTargetId="guestbook-message"
          className="mt-6 inline-block rounded-full bg-lime px-5 py-3 text-sm font-bold text-forest transition hover:-translate-y-0.5 hover:bg-cream"
        >
          🙌 Hands up, I got had
        </SectionLink>

        <p className="mt-4 text-sm text-[#7dff9a]">
          Confess in the guestbook. No judgment. Probably.
        </p>
      </div>
    </div>
  )
}

type PhoneTheme = {
  /** The phone's body. */
  frame: string
  /** The screen behind everything (textures live in `screenStyle`). */
  screen: string
  screenStyle?: CSSProperties
  header: string
  headerStyle?: CSSProperties
  kicker: string
  title: string
  tile: string
  status: string
  home: string
}

/** Each card dresses the phone differently. */
const phoneThemes: Record<SideQuestItem["type"], PhoneTheme> = {
  // clean light
  hobbies: {
    frame: "border-[#f4f1e6] bg-[#f4f1e6] shadow-[0_24px_70px_rgba(6,43,32,0.18),inset_0_0_0_1px_rgba(6,43,32,0.08)]",
    screen: "bg-[#fbfaf4]",
    header: "bg-[#fbfaf4] text-forest",
    kicker: "text-moss",
    title: "font-serif tracking-[-0.05em]",
    tile: "bg-lime text-forest",
    status: "text-forest",
    home: "bg-forest/25",
  },
  // manga: screentone dots, speed lines behind the title
  anime: {
    frame: "border-[#111] bg-[#111] shadow-[0_24px_70px_rgba(0,0,0,0.28)]",
    screen: "bg-white",
    screenStyle: { backgroundImage: "radial-gradient(rgba(17,17,17,0.16) 0.9px, transparent 1.2px)", backgroundSize: "7px 7px" },
    header: "border-b-[3px] border-[#111] bg-white text-[#111]",
    headerStyle: { backgroundImage: "repeating-conic-gradient(from 0deg at 88% 60%, rgba(17,17,17,0.13) 0deg 1.6deg, transparent 1.6deg 8deg)" },
    kicker: "font-black text-[#e0245e]",
    title: "font-black uppercase italic tracking-tight",
    tile: "border-2 border-[#111] bg-white text-[#111]",
    status: "text-[#111]",
    home: "bg-[#111]/40",
  },
  // dojo: wood planks, red accents
  sports: {
    frame: "border-[#4a2e1a] bg-[#4a2e1a] shadow-[0_24px_70px_rgba(60,30,10,0.3)]",
    screen: "bg-[#f1e3c8]",
    screenStyle: { backgroundImage: "repeating-linear-gradient(90deg, transparent 0 58px, rgba(110,70,35,0.12) 58px 60px)" },
    header: "border-b-4 border-[#b3261e] text-[#fff4e2]",
    headerStyle: { backgroundImage: "repeating-linear-gradient(90deg, #8a5a33 0 34px, #7a4d2a 34px 36px, #96653b 36px 74px, #7a4d2a 74px 76px)" },
    kicker: "text-[#ffcf9e]",
    title: "font-serif tracking-[-0.05em]",
    tile: "bg-[#b3261e] text-white",
    status: "text-[#fff4e2]",
    home: "bg-[#4a2e1a]/40",
  },
  // notebook paper: ruled lines and a red margin
  shelf: {
    frame: "border-[#31473b] bg-[#31473b] shadow-[0_24px_70px_rgba(6,43,32,0.22)]",
    screen: "bg-[#fbf7ec]",
    screenStyle: {
      backgroundImage: "linear-gradient(to right, transparent 30px, rgba(214,80,80,0.45) 30px 31px, transparent 31px), repeating-linear-gradient(to bottom, transparent 0 27px, rgba(70,110,170,0.22) 27px 28px)",
    },
    header: "border-b border-dashed border-[#9a4a6b]/40 bg-[#fbf7ec] text-forest",
    kicker: "text-[#9a4a6b]",
    title: "font-serif italic tracking-[-0.04em]",
    tile: "bg-pink text-forest",
    status: "text-forest",
    home: "bg-forest/25",
  },
  // retro CRT / VHS
  secret: {
    frame: "border-[#1c1c1c] bg-[#1c1c1c] shadow-[0_24px_70px_rgba(0,0,0,0.35)]",
    screen: "bg-[#0c120e]",
    screenStyle: { backgroundImage: "repeating-linear-gradient(to bottom, rgba(255,255,255,0.05) 0 1px, transparent 1px 3px), radial-gradient(ellipse at center, rgba(125,255,154,0.08), transparent 70%)" },
    header: "bg-transparent font-mono text-[#7dff9a]",
    kicker: "text-[#7dff9a]/70",
    title: "font-mono uppercase tracking-tight [text-shadow:0_0_10px_rgba(125,255,154,0.55)]",
    tile: "bg-[#1f2a22] text-[#7dff9a]",
    status: "font-mono text-[#7dff9a]",
    home: "bg-[#7dff9a]/30",
  },
}

const minuteListeners = (notify: () => void) => {
  const timer = window.setInterval(notify, 15_000)
  return () => window.clearInterval(timer)
}
const clockNow = () => {
  const now = new Date()
  return `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`
}

/** A real clock in the browser; the server (and the first paint) says 9:41, then it catches up. */
function PhoneStatusBar({ className }: { className: string }) {
  const time = useSyncExternalStore(minuteListeners, clockNow, () => "9:41")
  return (
    <div aria-hidden="true" className={`flex items-center justify-between px-6 pt-2.5 text-[11px] font-bold tabular-nums ${className}`}>
      <span>{time}</span>
      <span className="flex items-center gap-1">
        <Signal size={12} strokeWidth={2.5} />
        <Wifi size={12} strokeWidth={2.5} />
        <BatteryMedium size={16} strokeWidth={2} />
      </span>
    </div>
  )
}

function InspectingApp({
  selectedItem,
}: {
  selectedItem: SideQuestItem
}) {
  const theme = phoneThemes[selectedItem.type]
  const reduceMotion = useReducedMotion()
  // switching cards "powers on" the screen: a bright line that opens up, like an old set
  const powerOn = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : {
        initial: { opacity: 0.6, scaleY: 0.015, scaleX: 0.7, filter: "brightness(2.4)" },
        animate: { opacity: 1, scaleY: 1, scaleX: 1, filter: "brightness(1)" },
        exit: { opacity: 0, scaleY: 0.015, filter: "brightness(2)" },
        transition: { duration: 0.32, ease: [0.2, 0.8, 0.2, 1] as const },
      }

  return (
    <div className={`h-[520px] overflow-hidden rounded-[2.2rem] border-[7px] transition-colors duration-300 ${theme.frame}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={selectedItem.type}
          {...powerOn}
          className={`flex h-full origin-center flex-col overflow-hidden rounded-[1.6rem] ${theme.screen}`}
          style={theme.screenStyle}
        >
          <div className={`shrink-0 ${theme.header}`} style={theme.headerStyle}>
            <PhoneStatusBar className={theme.status} />
            <div className="flex items-center justify-between px-5 pb-4 pt-3">
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-[0.22em] ${theme.kicker}`}>
                  Inspecting
                </p>

                <h3 className={`mt-2 text-4xl leading-none ${theme.title}`}>
                  {selectedItem.title}
                </h3>
              </div>

              <div className={`grid h-11 w-11 place-items-center rounded-2xl text-2xl ${theme.tile}`}>
                {selectedItem.emoji}
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {selectedItem.type === "hobbies" ? <HobbiesScreen /> : null}
            {selectedItem.type === "anime" ? <AnimeScreen /> : null}
            {selectedItem.type === "shelf" ? <ShelfScreen /> : null}
            {selectedItem.type === "sports" ? <KarateScreen /> : null}
            {selectedItem.type === "secret" ? <LegacyScreen /> : null}
          </div>

          <div className="shrink-0 px-5 py-3">
            <div className={`mx-auto h-1.5 w-20 rounded-full ${theme.home}`} />
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function RecommendationConsole() {
  const [recommendation, setRecommendation] = useState("")
  const [recommendations, setRecommendations] = useState(starterRecommendations)
  const suggestionInput = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  )

  async function submitRecommendation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmed = recommendation.trim()
    if (!trimmed) return

    setStatus("sending")

    const ok = await sendToFormspree({ type: "Side quest suggestion", suggestion: trimmed })
    if (!ok) {
      setStatus("error")
      return
    }

    setRecommendations((current) => [trimmed, ...current])
    setRecommendation("")
    setStatus("sent")
  }


  return (
    <div
      id="side-quest-suggestions"
      className="mt-5 overflow-hidden rounded-[2rem] border border-forest/10 bg-[#eef3d7] p-4 shadow-[0_18px_50px_rgba(6,43,32,0.1)]"
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#254333]">
            Suggestions
          </p>

          <p className="mt-1 text-xs font-semibold text-[#4c6d5d]">
            Dare me a sketch, suggest a book, or drop a side quest.
          </p>
        </div>

        <span className="h-2 w-2 rounded-full bg-forest" />
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold text-[#4c6d5d]">Tap one to start yours:</p>
        <div className="space-y-2">
          {recommendations.slice(0, 3).map((item, index) => (
            <button
              key={`${item}-${index}`}
              type="button"
              onClick={() => {
                setRecommendation(`${item}: `)
                if (status !== "idle") setStatus("idle")
                suggestionInput.current?.focus()
              }}
              className={`block w-full rounded-2xl border border-forest/10 px-4 py-3 text-left text-sm font-semibold transition hover:-translate-y-0.5 ${
                index % 2 === 0 ? "bg-forest text-lime" : "bg-white/70"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={submitRecommendation} className="mt-4 space-y-3">
        <div className="flex gap-2">
          <input
            ref={suggestionInput}
            name="suggestion"
            value={recommendation}
            onChange={(event) => {
              setRecommendation(event.target.value)
              if (status !== "idle") setStatus("idle")
            }}
            placeholder="drop a recommendation..."
            className="min-w-0 flex-1 rounded-full border border-forest/10 bg-white/70 px-4 py-3 text-sm text-forest outline-none placeholder:text-[#78917a] focus:border-forest"
          />

          <button
            type="submit"
            disabled={status === "sending"}
            className="grid h-12 w-12 place-items-center rounded-full bg-forest text-lime transition hover:bg-fern disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Send recommendation"
          >
            <Send size={17} />
          </button>
        </div>

        {status === "sending" ? (
          <p className="text-xs font-semibold text-[#4c6d5d]">
            Sending the side quest...
          </p>
        ) : null}

        {status === "sent" ? (
          <p className="rounded-2xl bg-lime px-4 py-3 text-xs font-bold text-forest">
            Side quest received. I will pretend I am mentally prepared.
          </p>
        ) : null}

        {status === "error" ? (
          <p className="rounded-2xl bg-pink px-4 py-3 text-xs font-bold text-forest">
            Something broke. Very on brand. Try again once.
          </p>
        ) : null}
      </form>
    </div>
  )
}

export function SideQuestsSection() {
  const [selectedItem, setSelectedItem] = useState<SideQuestItem>(
    sideQuestItems[0],
  )

  const inspector = useRef<HTMLDivElement>(null)

  function handleSelect(item: SideQuestItem) {
    setSelectedItem(item)
    // the tape opens YouTube in a new tab; the phone quietly waits with the confession screen
    if (item.type === "secret") return
    // one column (below xl): the inspector is far down the page, so bring it into view
    if (window.matchMedia("(max-width: 1279px)").matches) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      requestAnimationFrame(() => inspector.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" }))
    }
  }


  return (
    <section
      id="side-quests"
      className="relative overflow-hidden bg-[#d9e7bd] px-6 py-24 text-forest lg:px-10"
    >
      <div className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-cream/50 blur-[90px]" />
      <div className="pointer-events-none absolute -right-24 bottom-24 h-72 w-72 rounded-full bg-[#7ab690]/30 blur-[90px]" />

      <div className="relative mx-auto max-w-6xl">
        <div className="grid gap-8 lg:grid-cols-[0.55fr_1fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-moss">
              03 / Side Quests<span data-perch="inline" aria-hidden="true" className="perch-spot" />
            </p>

            <p className="mt-6 max-w-xs text-base leading-7 text-[#315d47]">
              A smaller hobby dashboard for the human behind the commits. Pick a
              card and inspect the side quest.
            </p>
          </div>

          <h2 className="max-w-4xl font-serif text-5xl leading-[0.95] tracking-[-0.05em] sm:text-7xl">
            Proof that I exist outside VS Code.
          </h2>
        </div>

        <div className="mt-12 grid gap-8 xl:grid-cols-[0.95fr_390px]">
          <div className="clay-light relative overflow-hidden rounded-[2.5rem] border border-forest/10 bg-[#eef3d7] p-5">
            <div className="pointer-events-none absolute inset-0 opacity-[0.24]">
              <div className="h-full w-full bg-[linear-gradient(to_right,#0b2f23_1px,transparent_1px),linear-gradient(to_bottom,#0b2f23_1px,transparent_1px)] bg-[size:44px_44px]" />
            </div>

            <div className="relative mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-moss">
                  Side quest dashboard
                </p>

                <h3 className="mt-2 font-serif text-4xl leading-none tracking-[-0.05em]">
                  Pick a card.
                </h3>
              </div>

              <span className="rounded-full bg-forest px-4 py-2 text-xs font-bold text-lime">
                5 cards
              </span>
            </div>

            <div className="relative grid gap-4 p-1 sm:grid-cols-2">
              {sideQuestItems.map((item, index) => (
                <SideQuestCard
                  key={item.id}
                  item={item}
                  index={index}
                  isSelected={selectedItem.id === item.id}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          </div>

          <div ref={inspector} className="scroll-mt-24">
            <InspectingApp
              selectedItem={selectedItem}
            />

            <RecommendationConsole />
          </div>
        </div>
      </div>
    </section>
  )
}
