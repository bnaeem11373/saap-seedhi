// Gives a player in an online room a short-lived pass for Cloudflare's call relay, so voice works on
// networks that block phone-to-phone calls. The Cloudflare key stays here and never reaches a phone.
//
// The key is kept encrypted in Supabase's vault as saap_relay_key. Without one this answers with no
// servers, and the game keeps calling phone to phone.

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

/** Runs one of the two database functions that only this server key may use. */
async function ask(name: string, body: object = {}): Promise<unknown> {
  const key = serverKey()
  const reply = await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify(body),
  })
  if (!reply.ok) throw new Error(`${name} failed with ${reply.status}.`)
  return reply.json()
}

Deno.serve(async (req: Request) => {
  if (req.headers.get("origin") !== GAME) return answer(403)
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers })
  if (req.method !== "POST") return answer(405)

  try {
    const key = (await ask("saap_relay_key")) as { id: string; token: string } | null
    if (!key) return answer(200)
    // False once this caller, or everyone together, has had enough passes today.
    if ((await ask("saap_relay_allow", { who: await callerMark(req, serverKey()) })) !== true) return answer(429)
    const reply = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(key.id)}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key.token}`, "Content-Type": "application/json" },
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
