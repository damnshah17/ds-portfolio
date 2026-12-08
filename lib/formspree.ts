/** Single Formspree endpoint for every form on the site (guestbook, side-quest ideas). */
export const FORMSPREE_ENDPOINT = "https://formspree.io/f/mzdnvowj"

/** Posts fields to Formspree. Resolves true on success, false on any failure. */
export async function sendToFormspree(fields: Record<string, string>): Promise<boolean> {
  const body = new FormData()
  for (const [key, value] of Object.entries(fields)) body.append(key, value)
  try {
    const response = await fetch(FORMSPREE_ENDPOINT, { method: "POST", body, headers: { Accept: "application/json" } })
    return response.ok
  } catch {
    return false
  }
}
