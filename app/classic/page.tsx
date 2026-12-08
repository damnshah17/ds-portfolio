import { redirect } from "next/navigation"

/** The classic site now lives at "/"; keep old /classic links working. */
export default function Classic() {
  redirect("/")
}
