import { normalizeCode } from "@/game/online"
import { returnAddress } from "@/lib/account/client"

/** The room named in an invite link such as …/saap-seedhi/?room=AB12. */
export function invitedRoom(): string | null {
  const code = normalizeCode(new URL(window.location.href).searchParams.get("room") ?? "")
  return code.length === 4 ? code : null
}

export function clearInvite() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has("room")) return
  url.searchParams.delete("room")
  window.history.replaceState(window.history.state, "", url.toString())
}

export function inviteAddress(code: string): string {
  return `${returnAddress()}?room=${code}`
}
