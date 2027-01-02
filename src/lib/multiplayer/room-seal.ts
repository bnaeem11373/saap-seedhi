/** Slows down anyone who tries every possible room code. */
const ROUNDS = 300_000

const bytesOf = (text: string) => new TextEncoder().encode(text)

/** The room code becomes a key for the messages and a name for the channel, so relays see neither. */
export async function keysFor(code: string) {
  const secret = await crypto.subtle.importKey("raw", bytesOf(code), "PBKDF2", false, ["deriveBits"])
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: bytesOf("saap-seedhi room"), iterations: ROUNDS }, secret, 384))
  return {
    key: await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]),
    topic: [...bits.slice(32)].map((byte) => byte.toString(16).padStart(2, "0")).join(""),
  }
}

export async function seal(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytesOf(text)))
  let raw = ""
  for (const byte of [...iv, ...body]) raw += String.fromCharCode(byte)
  return btoa(raw)
}

/** Throws when the message was not sealed with this room's key. */
export async function unseal(key: CryptoKey, sealed: string): Promise<string> {
  const raw = Uint8Array.from(atob(sealed), (letter) => letter.charCodeAt(0))
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12) }, key, raw.slice(12)))
}
