import type { ShopResult } from "./shops";

/** Lowercases, strips Romanian diacritics and punctuation for matching. */
export function normalizeText(text: string): string {
  return text
    .toLocaleLowerCase("ro-RO")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text: string): string[] {
  return normalizeText(text).split(" ").filter(Boolean);
}

const CATEGORY_RULES: Array<{ label: string; terms: string[] }> = [
  { label: "Display", terms: ["display", "ecran", "lcd", "matrice", "touchscreen", "digitizer"] },
  { label: "Tastatură", terms: ["tastatura", "tastaturi", "keyboard", "keypad"] },
  { label: "Baterie", terms: ["baterie", "baterii", "acumulator", "acumulatori", "battery"] },
  { label: "Încărcător", terms: ["incarcator", "incarcatoare", "charger", "alimentator incarcare"] },
  { label: "SSD / HDD", terms: ["ssd", "hdd", "hard disk", "harddisk", "nvme"] },
  { label: "Memorie RAM", terms: ["memorie", "ddr", "dimm", "sodimm", "ram"] },
  { label: "Cooler / Ventilator", terms: ["cooler", "ventilator", "ventilatoare", "fan", "racire"] },
  { label: "Placă de bază", terms: ["placa de baza", "motherboard", "mainboard"] },
  { label: "Placă video", terms: ["placa video", "video card", "gpu", "geforce", "radeon"] },
  { label: "Procesor", terms: ["procesor", "processor", "cpu"] },
  { label: "Webcam", terms: ["webcam", "camera web"] },
  { label: "Touchpad", terms: ["touchpad", "trackpad"] },
  { label: "Difuzoare", terms: ["difuzor", "difuzoare", "speaker", "boxe", "boxa"] },
  { label: "Mouse", terms: ["mouse"] },
  { label: "Husă / Folie", terms: ["husa", "huse", "cover", "folie", "folii"] },
  { label: "Cablu / Adaptor", terms: ["cablu", "cabluri", "cable", "adaptor", "adapter", "docking", "dock"] },
];

/**
 * Guesses the component category from a product title (or query).
 * Single-word terms match whole tokens (so "ram" doesn't fire inside
 * "program"); longer terms may also prefix-match declensions.
 */
export function classifyCategory(title: string): string | null {
  const normalized = normalizeText(title);
  if (!normalized) return null;
  const tokens = normalized.split(" ");
  for (const rule of CATEGORY_RULES) {
    for (const term of rule.terms) {
      if (term.includes(" ")) {
        if (normalized.includes(term)) return rule.label;
      } else if (
        tokens.includes(term) ||
        (term.length >= 5 && tokens.some((t) => t.startsWith(term)))
      ) {
        return rule.label;
      }
    }
  }
  return null;
}

const QUERY_STOPWORDS = new Set([
  "pentru", "laptop", "notebook", "din", "cel", "cea", "cu", "de", "la", "si", "in", "un", "o", "pe", "gen",
]);

/** Strong off-topic signals: drop the result unless the query itself asks for them. */
const DENY_WORDS = ["pescuit", "undita", "undite", "boilies", "momeala", "carlige", "pluta pescuit"];

function distinctiveTerms(query: string): string[] {
  const terms = tokenize(query).filter((t) => t.length >= 3 && !QUERY_STOPWORDS.has(t));
  const unique = [...new Set(terms)];
  return unique.filter((t) => t.length >= 4 || /\d/.test(t));
}

/**
 * Drops results that don't actually match the query (e.g. fishing gear,
 * phone accessories showing up for component searches). A result is kept
 * when at least one distinctive query term appears in its title, and for
 * 3+ distinctive terms at least two must match — unless the category
 * guessed from the query matches the result's category.
 */
export function filterRelevantResults(results: ShopResult[], query: string): ShopResult[] {
  const distinct = distinctiveTerms(query);
  if (distinct.length === 0) return results;

  const queryNorm = normalizeText(query);
  const queryCategory = classifyCategory(query);
  const requireTwo = distinct.length >= 3;

  return results.filter((r) => {
    const titleNorm = normalizeText(r.title);
    const titleTokens = titleNorm.split(" ");
    const matches = distinct.filter(
      (t) => titleNorm.includes(t) || titleTokens.some((tok) => tok.startsWith(t))
    ).length;

    if (matches === 0) return false;
    if (requireTwo && matches < 2 && !(queryCategory && r.category === queryCategory)) return false;

    const denied = DENY_WORDS.some((w) => titleNorm.includes(w) && !queryNorm.includes(w));
    if (denied) return false;

    return true;
  });
}
