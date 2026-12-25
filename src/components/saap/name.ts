const KEY = "saap-seedhi-v1"

export function rememberedName(): string {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return ""
    const name = (JSON.parse(raw) as { name?: unknown }).name
    return typeof name === "string" ? name.trim().slice(0, 16) : ""
  } catch {
    return ""
  }
}

export function rememberName(name: string) {
  const next = name.trim().slice(0, 16)
  if (!next) return
  try {
    const raw = localStorage.getItem(KEY)
    const memory = raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
    localStorage.setItem(KEY, JSON.stringify({ ...memory, name: next }))
  } catch {
    /* ignore quota */
  }
}
