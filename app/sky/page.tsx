import type { Metadata } from "next"

import { WorldLoader } from "@/components/world/WorldLoader"

export const metadata: Metadata = {
  title: "Daaman Shah | Into the Sky",
  description: "A tiny 3D world: fly a bird between floating islands to explore Daaman Shah's work, journey, and side quests.",
}

export default function Sky() {
  return <WorldLoader />
}
