import type { SupabaseClient } from "@supabase/supabase-js"

// Both values are public by design. The database's row rules are what keep accounts private.
export const URL_BASE = "https://vavwajjxpbzyxcwhhair.supabase.co"
export const PUBLISHABLE_KEY = "sb_publishable_gXXBw9r4Mykffk2XY3s2UA_KFNm3Km9"

/**
 * Safarpolis uses the same login server and is published on the same web address, so the two games
 * can see each other's browser storage. This separate key keeps a Safarpolis login from counting here.
 */
const SESSION_KEY = "saap-seedhi-auth"

const RETURN_PARAMS = ["code", "error", "error_code", "error_description"]

let client: Promise<SupabaseClient> | null = null

/** Loaded on demand so guests never download it. */
export function getClient(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(URL_BASE, PUBLISHABLE_KEY, {
      auth: { storageKey: SESSION_KEY, flowType: "pkce", detectSessionInUrl: true, persistSession: true },
    }),
  )
  client.catch(() => {
    client = null
  })
  return client
}

export function hasSavedSession(): boolean {
  try {
    return localStorage.getItem(SESSION_KEY) !== null
  } catch {
    return false
  }
}

/** True while Google is handing the player back to the game. */
export function isReturning(): boolean {
  const url = new URL(window.location.href)
  return RETURN_PARAMS.some((key) => url.searchParams.has(key)) || /(^#|&)error=/.test(url.hash)
}

export function clearReturn() {
  const url = new URL(window.location.href)
  for (const key of RETURN_PARAMS) url.searchParams.delete(key)
  if (/(^#|&)error=/.test(url.hash)) url.hash = ""
  window.history.replaceState(window.history.state, "", url.toString())
}

export function returnAddress(): string {
  return `${window.location.origin}${import.meta.env.BASE_URL}`
}
