// Gives a player in an online room a short-lived pass for Cloudflare's call relay, so voice works on
// networks that block phone-to-phone calls. The Cloudflare key stays here and never reaches a phone.
//
// Needs two secrets: CLOUDFLARE_TURN_KEY_ID and CLOUDFLARE_TURN_TOKEN. Until both are set it answers
// with no servers, and the game keeps calling phone to phone.

const GAME = "https://bnaeem11373.github.io"
const PASS_SECONDS = 6 * 60 * 60

const headers = {
  "Access-Control-Allow-Origin": GAME,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  Vary: "Origin",
}

type IceServer = { urls: string | string[]; username?: string; credential?: string }

const answer = (status: number, iceServers: IceServer[] = []) => new Response(JSON.stringify({ iceServers }), { status, headers })

function serverKey(): string {
  const named = Deno.env.get("SUPABASE_SECRET_KEYS")
  if (named) {
    const key = JSON.parse(named).default
    if (key) return key
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
}

/** A stand-in for the caller's address that changes daily and can't be turned back into it. */
async function callerMark(req: Request, secret: string): Promise<string> {
  const address = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"
  const day = new Date().toISOString().slice(0, 10)
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret}|${day}|${address}`))
  return [...new Uint8Array(bytes).slice(0, 16)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

/** Counts this request. False once the caller, or everyone together, has had enough passes today. */
async function allowed(req: Request): Promise<boolean> {
  const key = serverKey()
  const reply = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/saap_relay_allow`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ who: await callerMark(req, key) }),
  })
  if (!reply.ok) throw new Error(`The daily count failed with ${reply.status}.`)
  return (await reply.json()) === true
}

Deno.serve(async (req: Request) => {
  if (req.headers.get("origin") !== GAME) return answer(403)
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers })
  if (req.method !== "POST") return answer(405)

  const id = Deno.env.get("CLOUDFLARE_TURN_KEY_ID")?.trim()
  const token = Deno.env.get("CLOUDFLARE_TURN_TOKEN")?.trim()
  if (!id || !token) return answer(200)

  try {
    if (!(await allowed(req))) return answer(429)
    const reply = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: PASS_SECONDS }),
    })
    if (!reply.ok) throw new Error(`Cloudflare answered ${reply.status}.`)
    const given = (await reply.json()).iceServers as IceServer | IceServer[]
    // Browsers refuse port 53 and waste time trying it.
    const servers = [given].flat().map((server) => ({ ...server, urls: [server.urls].flat().filter((url) => !/:53(\?|$)/.test(url)) }))
    return answer(200, servers.filter((server) => server.urls.length > 0))
  } catch (error) {
    console.error(error instanceof Error ? error.message : "The relay pass failed.")
    return answer(502)
  }
})
