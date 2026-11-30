// Kit colours are free text entered by clubs ("Bleu", "Noir avec ligne jaune",
// "Bordeuax et bleu"…). This finds the colour words, in order, in FR/NL/EN.

export type Colour = "red" | "orange" | "yellow" | "green" | "blue" | "purple" | "pink" | "brown" | "black" | "white" | "grey";

const WORDS: [Colour, string[]][] = [
  ["red", ["rouge", "rood", "red", "bordeaux", "bordeuax", "bordo", "grenat", "cerise"]],
  ["orange", ["orange", "oranje"]],
  ["yellow", ["jaune", "geel", "yellow", "or", "goud", "gold", "dore"]],
  ["green", ["vert", "verte", "groen", "green", "kaki"]],
  ["blue", ["bleu", "bleue", "blauw", "blue", "marine", "navy", "ciel", "azur", "turquoise"]],
  ["purple", ["mauve", "violet", "violette", "paars", "purple", "lila", "magenta", "pourpre"]],
  ["pink", ["rose", "roze", "pink", "fuchsia"]],
  ["brown", ["brun", "brune", "bruin", "brown", "marron"]],
  ["black", ["noir", "noire", "zwart", "black"]],
  ["white", ["blanc", "blanche", "wit", "white"]],
  ["grey", ["gris", "grise", "grijs", "grey", "gray", "argent", "zilver", "silver", "anthracite"]],
];

const LOOKUP = new Map<string, Colour>(WORDS.flatMap(([c, ws]) => ws.map((w) => [w, c] as const)));

export function parseColours(text: string | null | undefined): Colour[] {
  if (!text) return [];
  const tokens = text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^a-z]+/);
  const out: Colour[] = [];
  for (const t of tokens) {
    const c = LOOKUP.get(t);
    if (c && !out.includes(c)) out.push(c);
  }
  return out;
}

/** Circle emoji per colour; pink and grey have no circle emoji. */
export const EMOJI: Partial<Record<Colour, string>> = {
  red: "🔴",
  orange: "🟠",
  yellow: "🟡",
  green: "🟢",
  blue: "🔵",
  purple: "🟣",
  brown: "🟤",
  black: "⚫",
  white: "⚪",
};

/** "🔵 Bleu" / "⚫🟡 Noir avec ligne jaune" / "Rose" (no emoji). */
export function withEmoji(text: string): string {
  const dots = parseColours(text)
    .map((c) => EMOJI[c] ?? "")
    .join("");
  return dots ? `${dots} ${text}` : text;
}
