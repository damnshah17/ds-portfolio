"use client"

import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import Link from "next/link"
import { Feather, X } from "lucide-react"
import { SectionLink } from "@/components/navigation/SectionLink"

const links = [
  { label: "Home", href: "#home", id: "home" },
  { label: "Journey", href: "#journey", id: "journey" },
  { label: "Work", href: "#work", id: "work" },
  { label: "Side Quests", href: "#side-quests", id: "side-quests" },
  { label: "Guestbook", href: "#guestbook", id: "guestbook" },
  { label: "Contact", href: "#contact", id: "contact" },
] as const

export function DynamicIslandNav() {
  const [isOpen, setIsOpen] = useState(false)
  const [activeSection, setActiveSection] = useState("home")

  const isHome = activeSection === "home"
  const shouldShowFullNav = isHome || isOpen

  useEffect(() => {
    // Fires only when a section crosses the line 35% down the viewport,
    // instead of measuring every section on every scroll event.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          setActiveSection(entry.target.id)
          if (entry.target.id === "home") setIsOpen(false)
        }
      },
      { rootMargin: "-35% 0px -65% 0px" },
    )
    for (const link of links) {
      const section = document.getElementById(link.id)
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [])

  function handleNavigate() {
    if (!isHome) {
      setIsOpen(false)
    }
  }

  const activeLabel =
    links.find((link) => link.id === activeSection)?.label ?? "Home"

  return (
    <div className="pointer-events-none fixed inset-x-0 top-5 z-50 flex justify-center px-4">
      <motion.nav
        aria-label="Main navigation"
        layout
        onMouseEnter={() => {
          if (!isHome) setIsOpen(true)
        }}
        onMouseLeave={() => {
          if (!isHome) setIsOpen(false)
        }}
        className="pointer-events-auto flex max-w-full items-center overflow-hidden rounded-3xl border border-cream/20 bg-[#0b3528]/90 px-2 py-2 shadow-[0_12px_35px_rgba(0,0,0,0.22)] backdrop-blur-xl"
      >
        {!isHome ? (
          <button
            type="button"
            onClick={() => setIsOpen((value) => !value)}
            aria-label={isOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={isOpen}
            className="flex h-10 shrink-0 items-center justify-center rounded-full bg-lime px-4 text-sm font-bold text-forest transition hover:bg-cream"
          >
            {isOpen ? <X size={18} /> : "DS"}
          </button>
        ) : null}

        <AnimatePresence initial={false}>
          {shouldShowFullNav ? (
            <motion.div
              initial={{ width: isHome ? "auto" : 0, opacity: 0 }}
              animate={{ width: "auto", opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.1, ease: "easeOut" }}
              className="overflow-hidden"
            >
              <div className="flex max-w-[calc(100vw-5rem)] flex-nowrap items-center gap-1 overflow-x-auto px-2 [scrollbar-width:none] md:gap-2">
                {links.map((link) => {
                  const isActive = activeSection === link.id

                  return (
                    <SectionLink
                      key={link.href}
                      href={link.href}
                      onNavigate={handleNavigate}
                      aria-current={isActive ? "location" : undefined}
                      className={`relative whitespace-nowrap rounded-full px-3 py-2 text-xs font-medium transition md:px-4 md:text-sm ${
                        isActive
                          ? "text-forest"
                          : "text-[#e7eadf] hover:bg-white/10 hover:text-lime"
                      }`}
                    >
                      {isActive ? (
                        <motion.span
                          layoutId="nav-active-pill"
                          className="absolute inset-0 rounded-full bg-cream"
                          transition={{
                            type: "spring",
                            stiffness: 320,
                            damping: 30,
                          }}
                        />
                      ) : null}

                      <span className="relative z-10">{link.label}</span>
                    </SectionLink>
                  )
                })}
                <Link
                  href="/sky"
                  className="ml-1 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-lime/15 px-3 py-2 text-xs font-semibold text-lime transition hover:bg-lime hover:text-forest md:px-4 md:text-sm"
                >
                  <Feather size={14} aria-hidden="true" /> Sky
                </Link>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: "auto", opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.1 }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2 px-3">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                <span className="whitespace-nowrap text-xs font-medium text-[#e7eadf]">
                  {activeLabel}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>
    </div>
  )
}
