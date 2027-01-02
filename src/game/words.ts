/** A word filter for names and usernames. It also catches look-alike spellings such as sh1t, f.u.c.k and fuuuck. */
const STRONG = ["fuck", "cunt", "bitch", "bullshit", "nigger", "nigga", "faggot", "whore", "asshole", "pussy", "hitler", "chutiya", "chutiye", "madarchod", "bhenchod", "behenchod", "bhosdi"]
/** Only as whole words, so names like Shital, Wankhede and Hitchcock pass. */
const WHOLE = ["shit", "slut", "wank", "twat", "dick", "cock", "bastard", "prick", "retard", "fag", "chink", "spic", "kike", "tranny", "raghead", "wetback", "gook", "coon", "kys", "nazi", "rape", "rapist", "porn", "gandu"]
const SCRIPT = ["چوتیا", "مادرچود", "بہنچود", "شرموط", "قحبة"]
const ALLOW = new Set(["scunthorpe", "spicy"])
const LEET: Record<string, string> = { "0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "5": "s", $: "s", "7": "t", "+": "t", "8": "b", "9": "g" }

const stretchy = (word: string) => [...word].map((letter) => `${letter}+`).join("")
const STRONG_RE = new RegExp(STRONG.map(stretchy).join("|"))
const WHOLE_RE = new RegExp(`^(?:${WHOLE.map(stretchy).join("|")})(?:s|es|ed|er|ers|ing|ty|y|head|face)?$`)

export function isBad(word: string): boolean {
  const plain = [...word.toLowerCase()].map((letter) => LEET[letter] ?? letter).join("").replace(/[^a-z]/g, "")
  if (SCRIPT.some((bad) => word.includes(bad))) return true
  return plain !== "" && !ALLOW.has(plain) && (STRONG_RE.test(plain) || WHOLE_RE.test(plain))
}

/** Puts stars in place of bad words. Other words stay as they are. */
export function cleanWords(text: string): string {
  const stars = (word: string) => "*".repeat([...word].length)
  // "f u c k" is only bad when the spaces are taken out.
  if (/^(?:\S\s+)+\S$/.test(text.trim()) && isBad(text)) return stars(text)
  return text.replace(/\S+/g, (word) => (isBad(word) ? stars(word) : word))
}
