import { workProjects } from "@/components/data/work"

export type IslandId = "hub" | "work" | "journey" | "sidequests" | "postoffice"

export type Island = {
  id: IslandId
  /** Short name for HUD buttons and 3D labels. */
  name: string
  /** Heading shown at the top of the panel. */
  panelTitle: string
  /** One-liner for the "nearby" prompt. */
  blurb: string
  /** [x, top-of-grass y, z] */
  position: [number, number, number]
  radius: number
  /** Landmarks are authored at a small scale and grown by this factor. */
  decorScale: number
  grass: string
  accent: string
}

export const palette = {
  deep: "#062b20",
  forest: "#0b2f23",
  lime: "#d5e8b4",
  cream: "#f7f3e8",
  gold: "#e1aa66",
  pink: "#f0a6c8",
  sky: "#9ad7f5",
} as const

export const islands: Island[] = [
  {
    id: "hub",
    name: "Hub",
    panelTitle: "Hello, I'm Daaman",
    blurb: "the signpost knows who I am",
    position: [0, 0, 0],
    radius: 21,
    decorScale: 2.4,
    grass: "#7fb86a",
    accent: palette.lime,
  },
  {
    id: "work",
    name: "Work",
    panelTitle: "Work",
    blurb: "one monument per project",
    position: [80, 6, -22],
    radius: 23,
    decorScale: 2.4,
    grass: "#8cc07a",
    accent: palette.gold,
  },
  {
    id: "journey",
    name: "Journey",
    panelTitle: "Journey",
    blurb: "stepping stones up to the flag",
    position: [-72, 12, -36],
    radius: 19.5,
    decorScale: 2.4,
    grass: "#78b36f",
    accent: palette.pink,
  },
  {
    id: "sidequests",
    name: "Side Quests",
    panelTitle: "Side Quests",
    blurb: "a torii, a bookshelf, and a cube",
    position: [-50, 3, 66],
    radius: 21,
    decorScale: 2.4,
    grass: "#86bd73",
    accent: palette.sky,
  },
  {
    id: "postoffice",
    name: "Post Office",
    panelTitle: "Guestbook & Contact",
    blurb: "the penguin is guarding the mail",
    position: [58, 1, 66],
    radius: 19.5,
    decorScale: 2.4,
    grass: "#7ab86c",
    accent: palette.cream,
  },
]

export const islandById = Object.fromEntries(islands.map((island) => [island.id, island])) as Record<IslandId, Island>

/** The Hub stump where the bird waits, in the Hub's (unscaled) decor space. */
export const stumpLocal: [number, number, number] = [0, 0.8, 4.5]

/** The same stump top in world space. */
export const perchSpot: [number, number, number] = [
  stumpLocal[0] * islandById.hub.decorScale,
  stumpLocal[1] * islandById.hub.decorScale,
  stumpLocal[2] * islandById.hub.decorScale,
]

/** How far below the grass the rocky underside reaches. */
export const islandDepth = (island: Island) => island.radius * 1.4 + 1

export const featuredProjects = workProjects.filter((project) => project.collection === "featured")

export const accentColor = {
  lime: palette.lime,
  gold: palette.gold,
  sky: palette.sky,
  pink: palette.pink,
  cream: palette.cream,
} as const

/** Maps old in-page anchors to the island that now holds that section. */
export const hashToIsland: Record<string, IslandId> = {
  home: "hub",
  work: "work",
  journey: "journey",
  "side-quests": "sidequests",
  "side-quest-suggestions": "sidequests",
  guestbook: "postoffice",
  contact: "postoffice",
}
