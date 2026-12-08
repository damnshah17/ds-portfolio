"use client"

import { useLayoutEffect, useRef } from "react"
import { X } from "lucide-react"

import { Hero } from "@/components/home/Hero"
import { JourneyTimeline } from "@/components/journey/JourneyTimeline"
import { WorkSection } from "@/components/work/WorkSection"
import { SideQuestsSection } from "@/components/side-quests/SideQuestsSection"
import { GuestbookSection } from "@/components/guestbook/GuestbookSection"
import { ContactSection } from "@/components/contact/ContactSection"
import { islandById, type IslandId } from "@/components/world/islands"
import { useWorld, world } from "@/components/world/store"

function PanelContent({ island, projectId }: { island: IslandId; projectId?: string }) {
  switch (island) {
    case "hub": return <Hero showPortal={false} />
    case "work": return <WorkSection key={projectId ?? "none"} initialProjectId={projectId} />
    case "journey": return <JourneyTimeline />
    case "sidequests": return <SideQuestsSection />
    case "postoffice": return <><GuestbookSection /><ContactSection /></>
  }
}

/** Full-screen, accessible reading view for an island's existing section. */
export function IslandPanel() {
  const panel = useWorld((state) => state.panel)
  const dialog = useRef<HTMLDialogElement>(null)

  // Layout effect so this modal opens before any nested drawer's (passive) effect,
  // keeping a deep-linked project drawer stacked above the panel.
  useLayoutEffect(() => {
    const element = dialog.current
    if (!element) return
    if (panel) {
      if (!element.open) element.showModal()
      element.scrollTop = 0
    } else if (element.open) {
      element.close()
    }
  }, [panel])

  const island = panel ? islandById[panel.island] : null

  return (
    <dialog
      ref={dialog}
      aria-labelledby="world-panel-title"
      onCancel={(event) => { event.preventDefault(); world.closePanel() }}
      onClose={() => { if (world.getState().panel) world.closePanel() }}
      className="world-panel fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-deep p-0 text-cream backdrop:bg-transparent"
    >
      {panel && island && (
        <>
          <div className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-cream/10 bg-deep/90 px-4 py-3 backdrop-blur-md sm:px-6">
            <h2 id="world-panel-title" className="flex items-center gap-2 font-serif text-xl tracking-tight">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: island.accent }} aria-hidden="true" />
              {island.panelTitle}
            </h2>
            <button
              type="button"
              autoFocus
              onClick={() => world.closePanel()}
              className="inline-flex items-center gap-2 rounded-full border border-cream/25 px-4 py-2 text-sm font-semibold hover:bg-cream hover:text-deep"
            >
              Back to the sky <X size={16} aria-hidden="true" />
              <span className="sr-only">(Escape)</span>
            </button>
          </div>
          <PanelContent island={panel.island} projectId={panel.projectId} />
        </>
      )}
    </dialog>
  )
}
