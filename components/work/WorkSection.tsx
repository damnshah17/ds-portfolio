"use client"

import { useState } from "react"

import {
  type ProjectFilter,
  type WorkProject,
  workProjects,
} from "@/components/data/work"
import { ProjectDrawer } from "@/components/work/ProjectDrawer"
import { ProjectFilters } from "@/components/work/ProjectFilters"
import { ProjectPortal } from "@/components/work/ProjectPortal"

type WorkSectionProps = {
  /** Open this project's drawer on mount (used by the 3D world's monuments). */
  initialProjectId?: string
}

export function WorkSection({ initialProjectId }: WorkSectionProps = {}) {
  const [selectedProject, setSelectedProject] = useState<WorkProject | null>(
    () => workProjects.find((project) => project.id === initialProjectId) ?? null,
  )

  const [activeFilter, setActiveFilter] = useState<ProjectFilter>("All")

  return (
    <section
      id="work"
      className="bg-cream px-6 py-28 text-forest lg:px-10"
    >
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-8 lg:grid-cols-[0.55fr_1fr]">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-moss">
              02 / Work<span data-perch="inline" aria-hidden="true" className="perch-spot" />
            </p>

            <p className="mt-6 max-w-xs text-base leading-7 text-[#4c6d5d]">
              A few projects that explain the kinds of problems I like:
              real-time systems, product workflows, and tools that make
              information easier to use.
            </p>
          </div>

          <h2 className="max-w-4xl font-serif text-5xl leading-[0.95] tracking-[-0.05em] text-forest sm:text-7xl">
            Things I built, broke, fixed, and learned from.
          </h2>
        </div>

        <div className="mt-12 flex justify-center">
        <ProjectFilters
            activeFilter={activeFilter}
            onChange={setActiveFilter}
        />
        </div>

        <ProjectPortal
          activeFilter={activeFilter}
          onOpen={setSelectedProject}
        />
      </div>

      <ProjectDrawer
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
      />
    </section>
  )
}