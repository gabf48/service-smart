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

const FULL_LAPTOP_TOKENS = new Set(["laptop", "laptopuri", "notebook", "notebookuri", "macbook", "ultrabook"]);

/** Laptop product lines (ThinkPad, IdeaPad...). Parts mention a model too,
 *  so these only count together with CPU/screen/refurbished signals. */
const LAPTOP_MODEL_LINES = new Set([
  "thinkpad", "ideapad", "elitebook", "probook", "pavilion", "yoga", "legion", "omen",
  "vostro", "latitude", "precision", "inspiron", "aspire", "nitro", "predator", "spectre",
  "envy", "surface", "vivobook", "zenbook",
]);
const CPU_TOKENS = new Set(["ryzen", "athlon", "core", "i3", "i5", "i7", "i9", "pentium", "celeron"]);
const STORAGE_OR_RAM_TOKENS = new Set(["ssd", "hdd", "nvme", "ddr3", "ddr4", "ddr5", "ram", "memorie"]);
/** Titles starting with the part name are components even if they mention a CPU. */
const COMPONENT_FIRST_TOKENS = new Set([
  "procesor", "processor", "cpu", "memorie", "ram", "ssd", "hdd", "display", "ecran",
  "tastatura", "tastaturi", "baterie", "acumulator", "incarcator", "cooler", "ventilator",
]);

/**
 * True when the product IS a laptop computer, as opposed to a laptop part
 * (a memory or keyboard FOR a laptop). Covers titles starting with
 * "Laptop\u2026"/"Notebook\u2026" as well as refurbished listings named by
 * brand line ("Lenovo ThinkPad E15, Ryzen 5, 16GB, 512GB SSD\u2026").
 */
export function isFullLaptop(title: string): boolean {
  const tokens = tokenize(title);
  if (tokens[0] && FULL_LAPTOP_TOKENS.has(tokens[0])) return true;
  const hasCpu = tokens.some((t) => CPU_TOKENS.has(t));
  const hasModelLine = tokens.some((t) => LAPTOP_MODEL_LINES.has(t));
  if (!hasModelLine) {
    // Generic full-computer shape: CPU + storage/RAM specs, but the title
    // does not start with a component name ("Lenovo ThinkBook 15 G2,
    // Intel Core i5, 16GB DDR4, 512GB SSD" vs "Procesor Intel Core i5").
    const firstIsComponent = tokens[0] ? COMPONENT_FIRST_TOKENS.has(tokens[0]) : false;
    const hasStorageOrRam = tokens.some((t) => STORAGE_OR_RAM_TOKENS.has(t));
    return hasCpu && hasStorageOrRam && !firstIsComponent;
  }
  const isRefurbished = /refurbished|second hand|resigilat|reconditionat/i.test(title);
  // Screen size alone is not enough: display parts are titled e.g.
  // "Display Lenovo IdeaPad 3 15.6" and must not count as full laptops.
  return hasCpu || isRefurbished;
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
 * Whole laptops are classified "Laptop" first, so a laptop listing that
 * mentions its SSD/RAM specs is never mislabeled as a component.
 * Single-word terms match whole tokens (so "ram" doesn't fire inside
 * "program"); longer terms may also prefix-match declensions.
 */
export function classifyCategory(title: string): string | null {
  const normalized = normalizeText(title);
  if (!normalized) return null;
  if (isFullLaptop(title)) return "Laptop";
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

/** Off-topic signals: drop the result unless the query itself asks for them. */
const DENY_WORDS = ["pescuit", "undita", "undite", "boilies", "momeala", "carlige", "pluta pescuit"];

/**
 * Never shown, no matter what is searched (car parts etc. have nothing to
 * do with laptop components and must not appear on the site).
 */
const ALWAYS_DENY_PHRASES = ["bec auto", "becuri auto", "far auto", "piese auto", "becuri xenon"];
const ALWAYS_DENY_TOKENS = new Set(["xenon", "becuri", "bec", "halogen", "autolampa", "autolampe"]);

function isAlwaysDenied(titleNorm: string): boolean {
  if (ALWAYS_DENY_PHRASES.some((p) => titleNorm.includes(p))) return true;
  return titleNorm.split(" ").some((t) => ALWAYS_DENY_TOKENS.has(t));
}

/**
 * Chooses the terms a result title must contain. Short/generic queries
 * ("hp", "laptop", random 3-letter strings) fall back to looser tokens,
 * but there is ALWAYS at least one required term — a search can never
 * return unfiltered shop listings.
 *
 * When the query clearly names a component category (e.g. "memorie"),
 * the category's other synonyms are added as alternative matches:
 * "Kit RAM DDR4" is a relevant hit for "memorie DDR4" even though the
 * word "memorie" never appears in its title.
 */
function matchingTerms(query: string, queryCategory: string | null): Set<string> {
  const tokens = tokenize(query);
  const distinctive = [...new Set(tokens.filter((t) => !QUERY_STOPWORDS.has(t) && (t.length >= 4 || /\d/.test(t))))];
  const chosen =
    distinctive.length > 0
      ? distinctive
      : [...new Set(tokens.filter((t) => !QUERY_STOPWORDS.has(t) && t.length >= 2))];
  const base = chosen.length > 0 ? chosen : [...new Set(tokens)]; // stopword-only query, e.g. "laptop"

  const terms = new Set(base);
  if (queryCategory) {
    const rule = CATEGORY_RULES.find((r) => r.label === queryCategory);
    for (const syn of rule?.terms ?? []) {
      if (!syn.includes(" ")) terms.add(syn);
    }
  }
  return terms;
}

function termMatches(term: string, titleNorm: string, titleTokens: string[]): boolean {
  if (titleTokens.includes(term)) return true;
  if (term.length >= 4 && titleTokens.some((t) => t.startsWith(term))) return true;
  if (/\d/.test(term) && titleNorm.includes(term)) return true;
  return false;
}

/**
 * Drops results that don't actually match the query (random strings,
 * fishing gear, phone accessories, whole laptops when searching for
 * parts, car bulbs...). With 2+ search terms at least two must appear
 * in the title (so a motherboard mentioning DDR4 is not a memory result).
 */
export function filterRelevantResults(results: ShopResult[], query: string): ShopResult[] {
  const queryCategory = classifyCategory(query);
  const terms = matchingTerms(query, queryCategory);
  if (terms.size === 0) return [];

  const queryNorm = normalizeText(query);
  const queryTokens = queryNorm.split(" ");
  const queryAsksLaptop = queryTokens.some((t) => FULL_LAPTOP_TOKENS.has(t));
  // Number of distinct query terms (category synonyms do not count).
  const baseTermCount = matchingTerms(query, null).size;
  const requireTwo = baseTermCount >= 2;

  return results.filter((r) => {
    const titleNorm = normalizeText(r.title);
    const titleTokens = titleNorm.split(" ");

    if (isAlwaysDenied(titleNorm)) return false;
    if (isFullLaptop(r.title) && !queryAsksLaptop) return false;

    // A result classified in a different component category than the one
    // the user asked for is dropped even when a spec word matches
    // ("Placa de baza ... DDR4" is not a "memorie DDR4" result).
    if (queryCategory && r.category && r.category !== queryCategory && r.category !== "Laptop") {
      return false;
    }

    const matches = [...terms].filter((t) => termMatches(t, titleNorm, titleTokens)).length;
    if (matches === 0) return false;
    if (requireTwo && matches < 2) return false;

    const denied = DENY_WORDS.some((w) => titleNorm.includes(w) && !queryNorm.includes(w));
    if (denied) return false;

    return true;
  });
}
