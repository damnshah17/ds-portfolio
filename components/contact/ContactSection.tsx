"use client"

import { profile } from "@/components/data/profile"

import { Download, Mail } from "lucide-react"
import { PenguinScene } from "@/components/story/Characters"
import { FaGithub, FaLinkedin } from "react-icons/fa"

import { ContactLink } from "@/components/contact/ContactLink"

const contactLinks = {
  email: {
    href: `mailto:${profile.email}`,
    label: "Email",
    description: profile.email,
    icon: <Mail size={20} />,
  },
  resume: {
    href: profile.resumeUrl,
    label: "Resume",
    description: "View or download the latest PDF.",
    icon: <Download size={20} />,
    external: true,
  },
  github: {
    href: profile.github,
    label: "GitHub",
    description: "Projects, experiments, and code I am building in public.",
    icon: <FaGithub size={20} />,
    external: true,
  },
  linkedin: {
    href: profile.linkedin,
    label: "LinkedIn",
    description: "For roles, internships, referrals, and professional updates.",
    icon: <FaLinkedin size={20} />,
    external: true,
  },
}

export const lookingFor = "Software / AI / Full-stack roles"

export function ContactSection() {
  return (
    <section
      id="contact"
      className="relative overflow-hidden bg-deep px-6 py-24 text-cream lg:px-10"
    >
      <div className="pointer-events-none absolute -left-28 top-20 h-72 w-72 rounded-full bg-lime/10 blur-[90px]" />
      <div className="pointer-events-none absolute -right-28 bottom-16 h-72 w-72 rounded-full bg-sky/10 blur-[90px]" />

      <div className="relative mx-auto max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-lime">
              05 / Contact<span data-perch="inline" aria-hidden="true" className="perch-spot" />
            </p>

            <h2 className="mt-5 max-w-xl font-serif text-5xl leading-[0.95] tracking-[-0.05em] sm:text-7xl">
              Let&apos;s build something useful.
            </h2>

            <p className="mt-8 max-w-xl text-lg leading-8 text-[#c6d2c7]">
              For internships, software roles, AI projects, collaborations, or
              just a good technical conversation, this is the professional exit
              door.
            </p>
          </div>

          <div data-perch="edge" className="clay rounded-[2rem] border border-lime/15 bg-pine/85 p-6 backdrop-blur-md sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-lime">
                  Say hello
                </p>

                <h3 className="mt-4 font-serif text-4xl leading-none tracking-[-0.05em]">
                  {profile.name}
                </h3>

                <p className="mt-4 max-w-md text-sm leading-7 text-sage">
                  MS Computer Science student at Binghamton University with an
                  Artificial Intelligence Track, building across full-stack software, AI
                  applications, and backend systems.
                </p>
              </div>

              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-lime font-bold text-forest">
                DS
              </div>
            </div>

            <p className="mt-6 inline-flex flex-wrap items-center gap-2 rounded-2xl border border-lime/10 bg-deep/55 px-4 py-3 text-sm">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-mist">Looking for</span>
              <span className="font-semibold text-cream">{lookingFor}</span>
            </p>
          </div>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-[1fr_1fr_0.95fr]">
          <div className="grid gap-5">
            <ContactLink
              href={contactLinks.email.href}
              label={contactLinks.email.label}
              description={contactLinks.email.description}
              icon={contactLinks.email.icon}
            />

            <ContactLink
              href={contactLinks.github.href}
              label={contactLinks.github.label}
              description={contactLinks.github.description}
              icon={contactLinks.github.icon}
              external={contactLinks.github.external}
            />
          </div>

          <div className="grid gap-5">
            <ContactLink
              href={contactLinks.resume.href}
              label={contactLinks.resume.label}
              description={contactLinks.resume.description}
              icon={contactLinks.resume.icon}
              external={contactLinks.resume.external}
            />

            <ContactLink
              href={contactLinks.linkedin.href}
              label={contactLinks.linkedin.label}
              description={contactLinks.linkedin.description}
              icon={contactLinks.linkedin.icon}
              external={contactLinks.linkedin.external}
            />
          </div>

          <PenguinScene />
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-lime/15 pt-6 text-sm text-mist sm:flex-row sm:items-center sm:justify-between">
          <p>
            Built with care, curiosity, and a suspicious number of “one last changes.”
          </p>
          <p>© {new Date().getFullYear()} {profile.name}</p>
        </div>
      </div>
    </section>
  )
}
