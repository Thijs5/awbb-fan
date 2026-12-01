import { parseColours, type Colour } from "../shared/colors";
import type { Lang } from "./i18n";

const dutchColours: Record<Colour, string> = {
  red: "rood", orange: "oranje", yellow: "geel", green: "groen", blue: "blauw", purple: "paars",
  pink: "roze", brown: "bruin", black: "zwart", white: "wit", grey: "grijs",
};

const kitTerms = new Map<string, [english: string, dutch: string]>([
  ["et", ["and", "en"]],
  ["ou", ["or", "of"]],
  ["avec ligne", ["with a stripe in", "met een streep in"]],
  ["liseré", ["with trim in", "met bies in"]],
  ["bleu foncé", ["dark blue", "donkerblauw"]],
  ["bleu clair", ["light blue", "lichtblauw"]],
  ["bleu royal", ["royal blue", "koningsblauw"]],
  ["bleu marine", ["navy blue", "marineblauw"]],
  ["marine", ["navy blue", "marineblauw"]],
  ["navy", ["navy blue", "marineblauw"]],
  ["bordeaux", ["burgundy", "bordeauxrood"]],
  ["bordeuax", ["burgundy", "bordeauxrood"]],
  ["bordo", ["burgundy", "bordeauxrood"]],
  ["doré", ["gold", "goud"]],
  ["gold", ["gold", "goud"]],
  ["goud", ["gold", "goud"]],
  ["argent", ["silver", "zilver"]],
  ["silver", ["silver", "zilver"]],
  ["zilver", ["silver", "zilver"]],
  ["turquoise", ["turquoise", "turquoise"]],
  ["magenta", ["magenta", "magenta"]],
]);

export function kitColourLabel(text: string, lang: Lang, colours = parseColours(text)): string {
  if (lang === "fr" || !colours.length) return text;
  const translated = text.replace(/bleu\s+(?:foncé|clair|royal|marine)(?!\p{L})|avec\s+ligne(?!\p{L})|\p{L}+/giu, (term) => {
    const key = term.toLowerCase().replace(/\s+/g, " ");
    const known = kitTerms.get(key);
    if (known) return known[lang === "en" ? 0 : 1];
    const [colour] = parseColours(key);
    return colour ? (lang === "en" ? colour : dutchColours[colour]) : term;
  });
  return translated.charAt(0).toUpperCase() + translated.slice(1);
}
