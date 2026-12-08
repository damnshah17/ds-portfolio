import { ImageResponse } from "next/og"

export const alt = "Daaman Shah, Software Engineer: full-stack products, real-time systems, and applied AI"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(135deg, #062b20 0%, #0b3528 60%, #174b38 100%)",
          color: "#f7f3e8",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 6, textTransform: "uppercase", color: "#d5e8b4" }}>
          Daaman Shah · Software Engineer
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 84, lineHeight: 1, letterSpacing: -3 }}>
          <span>I turn strange ideas</span>
          <span style={{ color: "#d5e8b4" }}>into useful software.</span>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#b9c8ba" }}>
          Full-stack products · Real-time systems · Applied AI
        </div>
      </div>
    ),
    size,
  )
}
