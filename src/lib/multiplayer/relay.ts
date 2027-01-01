import { URL_BASE } from "../account/client"

const ASK_MS = 6000

/**
 * Asks our server for a short-lived pass to the call relay, which carries voice when two networks
 * won't let phones reach each other. Empty when no relay is set up, null when the ask failed.
 */
export async function askForRelay(): Promise<RTCIceServer[] | null> {
  try {
    const reply = await fetch(`${URL_BASE}/functions/v1/call-relay`, { method: "POST", signal: AbortSignal.timeout(ASK_MS) })
    if (!reply.ok) return null
    const { iceServers } = (await reply.json()) as { iceServers?: RTCIceServer[] }
    return Array.isArray(iceServers) ? iceServers : null
  } catch {
    return null
  }
}
