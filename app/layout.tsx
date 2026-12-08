import type { Metadata } from "next"
import { Fraunces, Inter } from "next/font/google"
import "./globals.css"
import { MotionPreferences } from "@/components/MotionPreferences"

const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap" })
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" })

export const metadata: Metadata = {
  metadataBase: new URL("https://daamanshah.vercel.app"),
  title: "Daaman Shah | Software Engineer",
  description:
    "Daaman Shah builds full-stack products, real-time systems, and applied AI applications. Software Engineer at Binghamton University; MS Computer Science, AI Track.",
  openGraph: {
    title: "Daaman Shah | Software Engineer",
    description: "Full-stack products, real-time systems, and applied AI. Explore engineering work, research, and a few side quests.",
    type: "website",
    url: "https://daamanshah.vercel.app/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Daaman Shah | Software Engineer",
    description: "Full-stack products, real-time systems, and applied AI.",
  },
  icons: {
    icon: "/icon.svg",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <body><MotionPreferences>{children}</MotionPreferences></body>
    </html>
  )
}
