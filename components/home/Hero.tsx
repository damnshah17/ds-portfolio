"use client"

import { SectionLink } from "@/components/navigation/SectionLink"
import { SkyPortal } from "@/components/world/portal/SkyPortal"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowDownRight, Download, Mail, MapPin, Sparkles } from "lucide-react"

import { profile } from "@/components/data/profile"

const roles = [
  "Software Engineer",
  "AI / ML Builder",
  "Full-Stack Engineer",
  "Problem Solver",
  "Professional Overthinker",
  "Anime-Backed Debugger",
]

export const currently = "surviving graduate school one assignment at a time (and trying not to open another tab while debugging)"

export const statusCards = [
  {
    label: "Mode",
    value: "Full-stack · Real-time · Applied AI",
  },
  {
    label: "Education",
    value: "MS CS · AI Track · 3.97/4.0 · Present",
  },
  {
    label: "Side quest",
    value: "Anime, gym, books, memes",
  },
]

export function Hero({ showPortal = true }: { showPortal?: boolean } = {}) {
  const [roleIndex, setRoleIndex] = useState(0)

  useEffect(() => {
    const roleTimer = window.setInterval(() => {
      setRoleIndex((index) => (index + 1) % roles.length)
    }, 2300)

    return () => {
      window.clearInterval(roleTimer)
    }
  }, [])

  return (
    <section
      id="home"
      className="relative flex min-h-screen items-center overflow-hidden px-6 pb-16 pt-28 lg:px-10"
    >
      <div className="pointer-events-none absolute -left-32 top-1/4 h-96 w-96 rounded-full bg-lime/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-[32rem] w-[32rem] rounded-full bg-[#7ab690]/10 blur-[140px]" />

      <div className="pointer-events-none absolute inset-0 opacity-[0.08]">
        <div className="h-full w-full bg-[linear-gradient(to_right,#f7f3e8_1px,transparent_1px),linear-gradient(to_bottom,#f7f3e8_1px,transparent_1px)] bg-[size:56px_56px]" />
      </div>

      <div className="relative mx-auto grid w-full max-w-6xl gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
        <div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-4"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-lime/20 bg-[#0a382a]/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-lime">
              <MapPin size={14} />
              Binghamton, New York
            </div>

            <p className="text-xl font-medium text-cream sm:text-2xl">
              Hey, I&apos;m{" "}
              <span className="font-semibold text-lime">
                {profile.name}
              </span>
              .
            </p>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.72, delay: 0.08 }}
            className="mt-6 max-w-4xl font-serif text-5xl leading-[0.9] tracking-[-0.06em] text-cream sm:text-7xl lg:text-[5.8rem]"
          >
            I turn strange ideas
            <span className="block text-lime">
              into useful software.
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.62, delay: 0.16 }}
            className="mt-6 max-w-2xl text-base leading-7 text-sage sm:text-lg"
          >
            {profile.role} At Binghamton, I work on Watson Tech Talent;
            my own projects explore reliable chat, game discovery, and AI-assisted tools.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.62, delay: 0.22 }}
            className="mt-6 flex flex-wrap items-center gap-3 border-t border-cream/15 pt-5"
          >
            <span className="text-sm text-mist">
              Currently functioning as
            </span>

            <div className="relative h-10 min-w-[260px] overflow-hidden rounded-full border border-cream/15 bg-[#0a382a]/70 px-4 py-2">
              <AnimatePresence mode="wait">
                <motion.p
                  key={roles[roleIndex]}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -14 }}
                  transition={{ duration: 0.24 }}
                  className="text-sm font-semibold text-cream"
                >
                  {roles[roleIndex]}
                </motion.p>
              </AnimatePresence>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.62, delay: 0.3 }}
            className="mt-7 flex flex-wrap gap-3"
          >
            <SectionLink
              href="#work"
              className="group inline-flex items-center gap-2 rounded-full bg-lime px-5 py-3 text-sm font-semibold text-forest transition hover:-translate-y-0.5 hover:bg-cream"
            >
              Explore my work
              <ArrowDownRight
                size={17}
                className="transition group-hover:translate-x-0.5 group-hover:translate-y-0.5"
              />
            </SectionLink>

            <a
              href={profile.resumeUrl}
              className="inline-flex items-center gap-2 rounded-full border border-cream/20 px-5 py-3 text-sm font-medium text-cream transition hover:border-lime hover:bg-white/5"
            >
              <Download size={16} />
              View resume
            </a>

            <SectionLink
              href="#contact"
              className="inline-flex items-center gap-2 rounded-full border border-cream/20 px-5 py-3 text-sm font-medium text-cream transition hover:border-lime hover:bg-white/5"
            >
              <Mail size={16} />
              Contact me
            </SectionLink>
          </motion.div>
        </div>

        <div>
          {showPortal && <SkyPortal />}

          <motion.aside
            data-perch="edge"
            initial={{ opacity: 0, y: 26, rotate: 1.5 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ duration: 0.72, delay: 0.24 }}
            className="clay relative rounded-[1.75rem] border border-cream/15 bg-[#0a382a]/90 p-5 backdrop-blur-sm"
          >
            <div className="absolute -right-4 -top-4 rotate-6 rounded-2xl bg-lime px-4 py-3 text-sm font-bold text-forest shadow-xl">
              Building...
            </div>

            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-lime" />
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-lime">
                The quick version
              </p>
            </div>

            <div className="mt-4 grid gap-2">
              {statusCards.map((card) => (
                <div
                  key={card.label}
                  className="rounded-2xl border border-cream/10 bg-deep/60 px-4 py-3"
                >
                  <p className="text-xs uppercase tracking-[0.18em] text-mist">
                    {card.label}
                  </p>
                  <p className="mt-1 text-base leading-6 text-cream">
                    {card.value}
                  </p>
                </div>
              ))}
            </div>

            <p className="mt-4 rounded-2xl border border-lime/20 bg-lime/10 px-4 py-3 text-sm leading-6 text-lime">
              <span className="text-xs uppercase tracking-[0.18em] text-mist">Currently · </span>
              {currently}
            </p>
          </motion.aside>
        </div>
      </div>
    </section>
  )
}
