/** 0 .. span-1, each value exactly equally likely. */
export function fairInt(span: number): number {
  if (span <= 1) return 0
  const limit = 0x100000000 - (0x100000000 % span)
  const buffer = new Uint32Array(1)
  let value = 0
  do {
    crypto.getRandomValues(buffer)
    value = buffer[0]
  } while (value >= limit)
  return value % span
}

/** One fair six-sided roll. Every face is 1 in 6. */
export function rollDie(): number {
  return fairInt(6) + 1
}
