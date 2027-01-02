/** The letter is what everyone starts with. The other 26 are free to pick. */
export const STYLES = [
  { id: "letter", name: "My letter" },
  { id: "mask", name: "Iron mask" },
  { id: "rickshaw", name: "Rickshaw" },
  { id: "truck", name: "Truck" },
  { id: "scooter", name: "Scooter" },
  { id: "rocket", name: "Rocket" },
  { id: "camel", name: "Camel" },
  { id: "elephant", name: "Elephant" },
  { id: "tiger", name: "Tiger" },
  { id: "goat", name: "Goat" },
  { id: "peacock", name: "Peacock" },
  { id: "owl", name: "Owl" },
  { id: "turtle", name: "Turtle" },
  { id: "cobra", name: "Cobra" },
  { id: "cat", name: "Cat" },
  { id: "chai", name: "Chai" },
  { id: "samosa", name: "Samosa" },
  { id: "jalebi", name: "Jalebi" },
  { id: "mango", name: "Mango" },
  { id: "chappal", name: "Chappal" },
  { id: "kite", name: "Kite" },
  { id: "cricket", name: "Cricket" },
  { id: "dhol", name: "Dhol" },
  { id: "star", name: "Star" },
  { id: "bolt", name: "Lightning" },
  { id: "crown", name: "Crown" },
  { id: "ghost", name: "Ghost" },
] as const

/** A metal rim around the piece, unlocked by winning. */
export const FINISHES = [
  { id: "plain", name: "Plain", wins: 0 },
  { id: "silver", name: "Silver", wins: 5 },
  { id: "gold", name: "Gold", wins: 15 },
  { id: "diamond", name: "Diamond", wins: 30 },
] as const

export type Style = (typeof STYLES)[number]["id"]
export type Finish = (typeof FINISHES)[number]["id"]
export type Piece = { style: Style; finish: Finish }

export const PLAIN_PIECE = "letter"

/** Reads a saved or received piece, such as "camel" or "camel.gold". Anything unknown is the plain letter. */
export function readPiece(raw: unknown): Piece {
  const [style, finish] = typeof raw === "string" ? raw.split(".") : []
  return {
    style: STYLES.find((item) => item.id === style)?.id ?? "letter",
    finish: FINISHES.find((item) => item.id === finish)?.id ?? "plain",
  }
}

export const writePiece = ({ style, finish }: Piece): string => (finish === "plain" ? style : `${style}.${finish}`)
export const cleanPiece = (raw: unknown): string => writePiece(readPiece(raw))

export const isOpen = (finish: Finish, wins: number) => wins >= FINISHES.find((item) => item.id === finish)!.wins

/** The same piece without a rim that these wins have not unlocked. */
export function earned(raw: unknown, wins: number): string {
  const piece = readPiece(raw)
  return writePiece(isOpen(piece.finish, wins) ? piece : { ...piece, finish: "plain" })
}

/** The rim that this win has just unlocked, if any. */
export const unlockedBy = (wins: number) => FINISHES.find((item) => item.wins > 0 && item.wins === wins)
