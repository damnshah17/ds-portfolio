"use client"

import { motion } from "motion/react"

import type { WorkProject } from "@/components/data/work"

type PortalProjectCardProps = {
  project: WorkProject
  index: number
  onOpen: (project: WorkProject) => void
}

const accentClasses = {
  lime: "bg-lime text-forest",
  gold: "bg-gold text-forest",
  sky: "bg-sky text-forest",
  pink: "bg-pink text-forest",
  cream: "bg-cream text-forest",
}

export function PortalProjectCard({
  project,
  index,
  onOpen,
}: PortalProjectCardProps) {
  return (
    <motion.button
      data-perch="edge"
      type="button"
      aria-haspopup="dialog"
      layout
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      exit={{ opacity: 0, y: -18, scale: 0.97 }}
      transition={{
        duration: 0.28,
        ease: "easeOut",
        delay: (index % 3) * 0.06,
      }}
      whileHover={{ y: -5, scale: 1.01 }}
      onClick={() => onOpen(project)}
      className="group relative min-h-[280px] overflow-hidden rounded-[1.75rem] border border-cream/12 bg-forest p-5 text-left shadow-[0_20px_55px_rgba(6,43,32,0.16)] transition hover:border-lime/45"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-36 w-36 rounded-full bg-lime/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-16 h-36 w-36 rounded-full bg-cream/5 blur-3xl" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${accentClasses[project.accent]}`}
          >
            {project.category}
          </span>

          {project.year && <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-sage">
            {project.year}
          </span>}
        </div>

        <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-sage transition group-hover:border-lime/50 group-hover:text-lime">
          Open
        </span>
      </div>

      <div className="relative mt-8">
        <h4 className="font-serif text-3xl leading-[1.05] tracking-[-0.05em] text-cream">
          {project.title}
          <span className="block text-[#8fb49a]">{project.subtitle}</span>
        </h4>

        <p className="mt-5 line-clamp-3 text-sm leading-6 text-[#c6d2c7]">
          {project.description}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {project.stack.slice(0, 4).map((tool) => (
            <span
              key={tool}
              className="rounded-full border border-white/15 px-3 py-1 text-xs text-sage"
            >
              {tool}
            </span>
          ))}
        </div>
        <div className="mt-5 border-t border-white/15 pt-4 text-xs leading-6 text-lime">
          {project.metrics.slice(0, 2).map((metric) => <p key={metric}>{metric}</p>)}
        </div>
      </div>
    </motion.button>
  )
}
