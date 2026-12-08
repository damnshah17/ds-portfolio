"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Download, Mail, MapPin, X } from "lucide-react"
import { FaGithub, FaLinkedin } from "react-icons/fa"

import type { WorkProject } from "@/components/data/work"
import { profile } from "@/components/data/profile"
import { animePicks, hobbyPicks, karateMoments, shelfPicks, sideQuestItems } from "@/components/data/sideQuests"
import { currently, statusCards } from "@/components/home/Hero"
import { lookingFor } from "@/components/contact/ContactSection"
import { GuestbookForm } from "@/components/guestbook/GuestbookForm"
import { ProjectDrawer } from "@/components/work/ProjectDrawer"
import { featuredProjects, islandById, type IslandId } from "@/components/world/islands"
import { journeyChronological, stopsFor } from "@/components/world/stops"
import { useWorld, world } from "@/components/world/store"
import { postmaster } from "@/components/world/postmaster"

const chip = "rounded-full border border-cream/20 px-2.5 py-1 text-xs text-cream/90"

function WorkCard({ project, onStory }: { project: WorkProject; onStory: () => void }) {
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime">
        {project.category} · {project.status}
      </p>
      <h3 className="mt-2 font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
        {project.title}
        <span className="block text-xl text-lime/90 sm:text-2xl">{project.subtitle}</span>
      </h3>
      <p className="mt-3 text-sm leading-6 text-cream/90">{project.description}</p>
      {project.metrics.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {project.metrics.map((metric) => (
            <li key={metric} className="rounded-xl bg-cream/10 px-3 py-2 text-sm font-semibold">{metric}</li>
          ))}
        </ul>
      )}
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Stack">
        {project.stack.map((tool) => <li key={tool} className={chip}>{tool}</li>)}
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onStory} className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-2 text-sm font-semibold text-deep hover:bg-cream">
          <BookOpen size={15} aria-hidden="true" /> Read the full story
        </button>
        {project.githubUrl && (
          <a href={project.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-cream/30 px-4 py-2 text-sm font-semibold hover:bg-cream/10">
            Code <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        )}
        {project.liveUrl && (
          <a href={project.liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-cream/30 px-4 py-2 text-sm font-semibold hover:bg-cream/10">
            Live <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        )}
        {project.publicationUrl && (
          <a href={project.publicationUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full border border-cream/30 px-4 py-2 text-sm font-semibold hover:bg-cream/10">
            Paper <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        )}
      </div>
    </>
  )
}

function JourneyCard({ index }: { index: number }) {
  const item = journeyChronological[index]
  const step = index + 1
  return (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime">
        Stone {step} · {item.period}
        {item.status === "present" && <span className="ml-2 rounded-full bg-lime px-2 py-0.5 text-[10px] text-deep">Current</span>}
      </p>
      <h3 className="mt-2 font-serif text-3xl leading-tight tracking-tight">{item.title}</h3>
      <p className="mt-1 text-sm text-cream/80">{item.organization}</p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-cream/65"><MapPin size={13} aria-hidden="true" />{item.location} · {item.mode}</p>
      <p className="mt-3 text-sm leading-6 text-cream/90">{item.description}</p>
      {item.details.length > 0 && (
        <ul className="mt-3 grid gap-2 text-sm leading-6 text-cream/85">
          {item.details.slice(0, 3).map((detail) => <li key={detail} className="border-l-2 border-lime/60 pl-3">{detail}</li>)}
        </ul>
      )}
      <p className="mt-3 rounded-xl bg-cream/10 px-3 py-2 text-sm leading-6"><span className="font-semibold text-lime">What it taught me: </span>{item.learned}</p>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">
        {item.skills.map((skill) => <li key={skill} className={chip}>{skill}</li>)}
      </ul>
    </>
  )
}

const eyebrow = "text-xs font-semibold uppercase tracking-[0.2em] text-lime"
const title = "mt-2 font-serif text-3xl leading-tight tracking-tight"
const pill = "inline-flex items-center gap-1.5 rounded-full border border-cream/30 px-4 py-2 text-sm font-semibold hover:bg-cream/10"

function ProfileLinks() {
  return (
    <div className="mt-5 flex flex-wrap gap-2">
      <a href={profile.resumeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-lime px-4 py-2 text-sm font-semibold text-deep hover:bg-cream">
        <Download size={15} aria-hidden="true" /> Resume
      </a>
      <a href={profile.github} target="_blank" rel="noreferrer" className={pill}><FaGithub size={15} aria-hidden="true" /> GitHub</a>
      <a href={profile.linkedin} target="_blank" rel="noreferrer" className={pill}><FaLinkedin size={15} aria-hidden="true" /> LinkedIn</a>
      <a href={`mailto:${profile.email}`} className={pill}><Mail size={15} aria-hidden="true" /> Email</a>
    </div>
  )
}

function HubCard({ index }: { index: number }) {
  if (index === 0) {
    return (
      <>
        <p className={eyebrow}>Hey, I&apos;m {profile.name}</p>
        <h3 className={title}>I turn strange ideas <span className="text-lime">into useful software.</span></h3>
        <p className="mt-3 text-sm leading-6 text-cream/90">
          {profile.role} At Binghamton, I work on Watson Tech Talent; my own projects explore reliable chat, game discovery, and AI-assisted tools.
        </p>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-cream/65"><MapPin size={13} aria-hidden="true" />Binghamton, New York</p>
        <ProfileLinks />
      </>
    )
  }
  return (
    <>
      <p className={eyebrow}>The quick version</p>
      <h3 className={title}>What I&apos;m up to</h3>
      <ul className="mt-4 grid gap-2">
        {statusCards.map((card) => (
          <li key={card.label} className="rounded-xl bg-cream/10 px-3 py-2">
            <span className="block text-[11px] uppercase tracking-[0.18em] text-cream/60">{card.label}</span>
            <span className="text-sm font-semibold">{card.value}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-xl border border-lime/25 bg-lime/10 px-3 py-2 text-sm leading-6 text-lime">
        <span className="font-semibold">Currently: </span>{currently}
      </p>
    </>
  )
}

function SideQuestCard({ index }: { index: number }) {
  if (index === 0) {
    const training = sideQuestItems.find((item) => item.type === "sports")
    return (
      <>
        <p className={eyebrow}>🥋 Training corner</p>
        <h3 className={title}>Karate, the long side quest</h3>
        {training && <p className="mt-2 text-sm leading-6 text-cream/90">{training.short}</p>}
        <ol className="mt-3 grid gap-2 text-sm leading-6 text-cream/85">
          {karateMoments.slice(0, 5).map((moment) => (
            <li key={moment.title} className="border-l-2 border-lime/60 pl-3">
              <span className="font-semibold text-cream">{moment.title}. </span>{moment.description}
            </li>
          ))}
        </ol>
      </>
    )
  }
  if (index === 1) {
    return (
      <>
        <p className={eyebrow}>🗂️ The shelf</p>
        <h3 className={title}>Books, sketches, cubes</h3>
        <ul className="mt-3 grid gap-2">
          {shelfPicks.map((pick) => (
            <li key={pick.title} className="rounded-xl bg-cream/10 px-3 py-2 text-sm leading-6">
              <span className="font-semibold">{pick.emoji} {pick.title}</span>
              <span className="ml-1.5 text-xs text-cream/60">{pick.category} · {pick.status}</span>
              <span className="block text-cream/85">{pick.line}</span>
            </li>
          ))}
        </ul>
      </>
    )
  }
  const watched = animePicks.filter((pick) => pick.watched)
  return (
    <>
      <p className={eyebrow}>🧭 Hobbies</p>
      <h3 className={title}>Life outside the editor</h3>
      <ul className="mt-3 grid gap-2">
        {hobbyPicks.map((hobby) => (
          <li key={hobby.title} className="rounded-xl bg-cream/10 px-3 py-2 text-sm leading-6">
            <span className="font-semibold">{hobby.emoji} {hobby.title}</span>
            <span className="ml-1.5 text-xs text-cream/60">{hobby.category}</span>
            <span className="block text-cream/85">{hobby.line}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-6 text-cream/90">
        <span className="font-semibold text-lime">🍥 Anime: </span>
        {watched.length} watched, including {watched.slice(0, 4).map((pick) => pick.title).join(", ")}.
      </p>
    </>
  )
}

function PostOfficeCard({ index }: { index: number }) {
  if (index === 0) {
    return (
      <>
        <p className={eyebrow}>Leave a note</p>
        <h3 className="mt-1 font-serif text-2xl leading-tight tracking-tight">Sign the internet wall.</h3>
        <p className="mb-3 mt-1 text-xs leading-5 text-cream/75">A quick note, reaction or recommendation. Name optional.</p>
        {/* flat: no card inside the card. The postmaster pins each note to the board */}
        <GuestbookForm variant="flat" onSent={(note) => postmaster.deliver(note)} />
      </>
    )
  }
  return (
    <>
      <p className={eyebrow}>Say hello</p>
      <h3 className={title}>Let&apos;s build something useful.</h3>
      <p className="mt-3 text-sm leading-6 text-cream/90">
        For internships, software roles, AI projects, collaborations, or just a good technical conversation.
      </p>
      <p className="mt-3 rounded-xl bg-cream/10 px-3 py-2 text-sm">
        <span className="text-[11px] uppercase tracking-[0.18em] text-cream/60">Looking for · </span>
        <span className="font-semibold">{lookingFor}</span>
      </p>
      <ProfileLinks />
    </>
  )
}

const subtitles: Record<IslandId, string> = {
  hub: "Start here",
  work: "One monument per project",
  journey: "Climb the stones, oldest to newest",
  sidequests: "Life outside the editor",
  postoffice: "Leave a note or say hello",
}

/** The reading layer for an island being explored: one stop at a time, keyboard and touch friendly. */
export function ExploreOverlay() {
  const explore = useWorld((state) => state.explore)
  const [story, setStory] = useState<WorkProject | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  // move focus into the card when exploring starts, so keyboard and screen-reader users land here
  const island = explore?.island
  useEffect(() => {
    if (island) heading.current?.focus({ preventScroll: true })
  }, [island])

  if (!explore) return null
  const meta = islandById[explore.island]
  const total = stopsFor(explore.island).length
  const project = explore.island === "work" ? featuredProjects[explore.index] : null

  return (
    <div className="world-fade-in pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 text-cream sm:p-6">
      <header className="flex items-start justify-between gap-3">
        <div className="world-glass pointer-events-auto rounded-2xl px-4 py-3">
          <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2 font-serif text-xl leading-none tracking-tight outline-none sm:text-2xl">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: meta.accent }} aria-hidden="true" />
            {meta.name}
          </h2>
          <p className="mt-1 text-xs text-lime">{subtitles[explore.island]}</p>
        </div>
        <button
          type="button"
          onClick={() => world.leaveExplore()}
          className="world-glass pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold hover:bg-cream hover:text-deep"
        >
          Back to the sky <X size={16} aria-hidden="true" />
          <span className="hidden rounded-md border border-cream/30 px-1.5 text-xs pointer-fine:inline">Esc</span>
        </button>
      </header>

      <section
        aria-live="polite"
        aria-label={`${stopsFor(explore.island)[explore.index]?.label || "Stop"}, ${explore.index + 1} of ${total}`}
        className="world-glass pointer-events-auto flex max-h-[52dvh] w-full flex-col overflow-hidden rounded-[1.5rem] p-5 sm:ml-auto sm:max-h-[calc(100dvh-11rem)] sm:max-w-md sm:self-end sm:p-6 md:-mt-4"
      >
        {/* long stories scroll here; Prev / Next stay put below */}
        <div className="-mr-2 min-h-0 flex-1 overflow-y-auto pr-2">
        {project ? <WorkCard project={project} onStory={() => setStory(project)} />
          : explore.island === "journey" ? <JourneyCard index={explore.index} />
          : explore.island === "hub" ? <HubCard index={explore.index} />
          : explore.island === "sidequests" ? <SideQuestCard index={explore.index} />
          : <PostOfficeCard index={explore.index} />}
        </div>

        <nav aria-label="Stops" className="mt-4 flex shrink-0 items-center justify-between gap-3 border-t border-cream/15 pt-4">
          <button type="button" onClick={() => world.exploreStep(-1)} className="inline-flex items-center gap-1 rounded-full border border-cream/25 px-3 py-2 text-sm hover:bg-cream/10">
            <ArrowLeft size={15} aria-hidden="true" /> Prev
          </button>
          <div className="flex items-center gap-1.5">
            {Array.from({ length: total }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to ${stopsFor(explore.island)[i]?.label || `stop ${i + 1}`}`}
                aria-current={i === explore.index ? "step" : undefined}
                onClick={() => world.explore(explore.island, i)}
                className={`h-2.5 rounded-full transition-all ${i === explore.index ? "w-6 bg-lime" : "w-2.5 bg-cream/35 hover:bg-cream/70"}`}
              />
            ))}
          </div>
          <button type="button" onClick={() => world.exploreStep(1)} className="inline-flex items-center gap-1 rounded-full border border-cream/25 px-3 py-2 text-sm hover:bg-cream/10">
            Next <ArrowRight size={15} aria-hidden="true" />
          </button>
        </nav>
        <button
          type="button"
          onClick={() => world.openPanel(explore.island)}
          className="mt-2 w-full shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-lime underline-offset-4 hover:underline"
        >
          See it all at once
        </button>
      </section>

      <p className="hidden text-center text-xs text-cream/85 [text-shadow:0_1px_3px_rgba(6,43,32,0.6)] pointer-fine:block">
        ← / → to hop between stops · Esc to walk around again
      </p>

      {/* only while still on Work: following a drawer link elsewhere closes it */}
      <ProjectDrawer project={explore.island === "work" ? story : null} onClose={() => setStory(null)} />
    </div>
  )
}
