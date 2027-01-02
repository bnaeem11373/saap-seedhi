import { PUBLISHABLE_KEY, URL_BASE } from "./account/client"

export const REASONS = {
  abuse: "Bullying or abuse",
  hate: "Hate speech",
  sexual: "Sexual content",
  threat: "Threats or danger",
  child: "A child is at risk",
  name: "Offensive name",
  cheating: "Cheating",
  other: "Something else",
} as const

export type Reason = keyof typeof REASONS

/** Who a report is about. In a room there is only a name, among friends also a username. */
export type Reported = { name: string; handle?: string; room?: string }

/** Works without an account, and doesn't say who sent it. */
export async function sendReport(who: Reported, reason: Reason, more: string): Promise<boolean> {
  try {
    const reply = await fetch(`${URL_BASE}/rest/v1/rpc/report_player`, {
      method: "POST",
      headers: { apikey: PUBLISHABLE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ from_app: "saap", why: reason, their_name: who.name, their_handle: who.handle, in_room: who.room, more }),
    })
    return reply.ok
  } catch {
    return false
  }
}
