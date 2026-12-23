import type {
  FinanceAccountCode,
  FinanceCategory,
  FinanceEntryType,
} from "../_types/personalFinance";

const ACCOUNT_CODES: FinanceAccountCode[] = ["ing", "bt", "cash", "revolut"];
const MONTHS: Record<string, number> = {
  ianuarie: 1,
  februarie: 2,
  martie: 3,
  aprilie: 4,
  mai: 5,
  iunie: 6,
  iulie: 7,
  august: 8,
  septembrie: 9,
  octombrie: 10,
  noiembrie: 11,
  decembrie: 12,
};

export interface FinanceCsvEntry {
  entry_date: string;
  account_code: FinanceAccountCode;
  entry_type: FinanceEntryType;
  title: string;
  amount: number;
  category: FinanceCategory;
  is_planned: boolean;
  import_key: string;
}

export interface FinanceCsvSnapshot {
  snapshot_date: string;
  snapshot_kind: "daily" | "monthly";
  account_code: FinanceAccountCode;
  balance: number;
  import_key: string;
}

export interface FinanceCsvImportPreview {
  openingBalances: Record<FinanceAccountCode, string>;
  entries: FinanceCsvEntry[];
  snapshots: FinanceCsvSnapshot[];
  warnings: string[];
  duplicateCount: number;
  plannedCount: number;
}

interface ParsedDateBlock {
  rowIndex: number;
  date: string;
  snapshotKind: "daily" | "monthly";
  balances: (number | null)[];
  transactions: {
    account_code: FinanceAccountCode;
    title: string;
    amount: number;
    rowIndex: number;
    accountIndex: number;
  }[];
  foodTotal: number | null;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  if (quoted) throw new Error("CSV-ul conține un câmp între ghilimele neterminat.");
  return rows;
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function parseDate(value: string): { date: string; monthlyBlock: boolean } | null {
  const numericDate = value.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  let day: number;
  let month: number;
  let year: number;
  let monthlyBlock = false;

  if (numericDate) {
    day = Number(numericDate[1]);
    month = Number(numericDate[2]);
    year = Number(numericDate[3]);
    monthlyBlock = day === 1 && year > 2026;
  } else {
    const namedDate = normalize(value).match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
    if (!namedDate) return null;
    day = Number(namedDate[1]);
    month = MONTHS[namedDate[2]] ?? 0;
    year = Number(namedDate[3]);
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    date: parsed.toISOString().slice(0, 10),
    monthlyBlock,
  };
}

function parseAmount(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const amount = Number(value.trim().replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(amount) ? amount : null;
}

function inferCategory(title: string, amount: number): FinanceCategory {
  const normalized = normalize(title);

  if (
    /\b(mancare|aliment|profi|mesopotamia|noodle|restaurant|lidl|kaufland|carrefour|auchan|market|food|pizza|sushi|cafe)\b/.test(normalized)
  ) {
    return "food";
  }
  if (/\b(combustibil|benzina|motorina|peco|omv|petrom|mol|lukoil|rompetrol)\b/.test(normalized)) {
    return "fuel";
  }
  if (/\b(chirie|utilitati|gaz|curent|electricitate|apa|internet)\b/.test(normalized)) {
    return "housing";
  }
  if (/\b(autobuz|transport|taxi|uber|bolt|tren|parcare)\b/.test(normalized)) {
    return "transport";
  }
  if (/\b(farmacie|medic|doctor|sanatate)\b/.test(normalized)) {
    return "health";
  }
  if (/\b(netflix|spotify|abonament|subscription)\b/.test(normalized)) {
    return "subscriptions";
  }
  if (amount > 0) return "income";
  if (/\b(cadou|jumbo|shopping|cumparaturi)\b/.test(normalized)) return "shopping";
  return "other";
}

function foodKeywords(title: string) {
  return inferCategory(title, -1) === "food";
}

function assignFoodItems(
  transactions: ParsedDateBlock["transactions"],
  target: number,
): Set<number> | null {
  const targetCents = Math.round(target * 100);
  if (targetCents <= 0) return new Set();

  const candidates = transactions
    .map((transaction, index) => ({ transaction, index }))
    .filter(({ transaction }) => transaction.amount < 0 && Math.round(Math.abs(transaction.amount) * 100) <= targetCents)
    .sort((left, right) => Number(foodKeywords(right.transaction.title)) - Number(foodKeywords(left.transaction.title)));

  const combinations = new Map<number, number[]>([[0, []]]);
  for (const { transaction, index } of candidates) {
    const value = Math.round(Math.abs(transaction.amount) * 100);
    const current = [...combinations.entries()];
    for (const [sum, selected] of current) {
      const next = sum + value;
      if (next <= targetCents && !combinations.has(next)) {
        combinations.set(next, [...selected, index]);
      }
    }
  }

  const selected = combinations.get(targetCents);
  return selected ? new Set(selected) : null;
}

export function parseFinanceCsv(
  text: string,
  options: { today: string; fingerprint: string },
): FinanceCsvImportPreview {
  const rows = parseCsv(text);
  const blocks: ParsedDateBlock[] = [];

  for (const [rowIndex, row] of rows.entries()) {
    const parsedDate = parseDate(row[0] ?? "");
    if (!parsedDate) continue;

    const balances = [2, 4, 6, 8].map((column) => parseAmount(row[column]));
    blocks.push({
      rowIndex,
      date: parsedDate.date,
      snapshotKind: parsedDate.monthlyBlock ? "monthly" : "daily",
      balances,
      transactions: [],
      foodTotal: null,
    });
  }

  if (blocks.length === 0) {
    throw new Error("Nu am găsit rânduri cu date în formatul așteptat (ZZ.LL.AAAA sau zi lună an).");
  }

  blocks.forEach((block, blockIndex) => {
    const endRow = blocks[blockIndex + 1]?.rowIndex ?? rows.length;
    for (let rowIndex = block.rowIndex + 1; rowIndex < endRow; rowIndex += 1) {
      const row = rows[rowIndex];
      const foodLabel = normalize(row[11] ?? "");
      const foodValue = parseAmount(row[10]);
      if (foodValue !== null && foodValue < 0 && !foodLabel.includes("avg/day")) {
        block.foodTotal = (block.foodTotal ?? 0) + Math.abs(foodValue);
      }

      ACCOUNT_CODES.forEach((accountCode, accountIndex) => {
        const title = row[1 + accountIndex * 2]?.trim();
        const amount = parseAmount(row[2 + accountIndex * 2]);
        if (!title || amount === null || amount === 0) return;
        block.transactions.push({
          account_code: accountCode,
          title,
          amount,
          rowIndex,
          accountIndex,
        });
      });
    }
  });

  const openingBlock = [...blocks].sort((left, right) => left.date.localeCompare(right.date))[0];
  const accountCodesInSheetOrder: FinanceAccountCode[] = ["ing", "bt", "cash", "revolut"];
  const openingBalances = Object.fromEntries(
    accountCodesInSheetOrder.map((code, index) => [code, String(openingBlock.balances[index] ?? 0)]),
  ) as Record<FinanceAccountCode, string>;

  const warnings: string[] = [];
  const entries: FinanceCsvEntry[] = [];
  let duplicateCount = 0;
  const seenAcrossMonthlyAndDaily = new Map<string, "monthly" | "daily">();

  for (const block of blocks) {
    const foodItems = block.foodTotal === null
      ? null
      : assignFoodItems(block.transactions, block.foodTotal);
    if (block.foodTotal !== null && foodItems === null) {
      warnings.push(
        `${block.date}: totalul zilnic de mâncare din fișier nu poate fi asociat exact tranzacțiilor pe cont.`,
      );
    }

    for (const [transactionIndex, transaction] of block.transactions.entries()) {
      const signature = [
        block.date,
        transaction.account_code,
        normalize(transaction.title),
        Math.round(Math.abs(transaction.amount) * 100),
      ].join(":");
      const existingBlockKind = seenAcrossMonthlyAndDaily.get(signature);
      if (existingBlockKind && existingBlockKind !== block.snapshotKind) {
        duplicateCount += 1;
        continue;
      }
      if (!existingBlockKind) seenAcrossMonthlyAndDaily.set(signature, block.snapshotKind);

      const category = foodItems?.has(transactionIndex)
        ? "food"
        : inferCategory(transaction.title, transaction.amount);
      entries.push({
        entry_date: block.date,
        account_code: transaction.account_code,
        entry_type: transaction.amount > 0 ? "income" : "expense",
        title: transaction.title,
        amount: Math.abs(transaction.amount),
        category,
        is_planned: block.date > options.today,
        import_key: `${options.fingerprint}:${transaction.rowIndex}:${transaction.accountIndex}`,
      });
    }
  }

  const snapshots = blocks.flatMap((block) =>
    block.balances.flatMap((balance, index) => {
      if (balance === null) return [];
      const accountCode = accountCodesInSheetOrder[index];
      return [{
        snapshot_date: block.date,
        snapshot_kind: block.snapshotKind,
        account_code: accountCode,
        balance,
        import_key: `${options.fingerprint}:${block.rowIndex}:${accountCode}:${block.snapshotKind}`,
      }];
    }),
  );

  const dec1 = blocks.find((block) => block.date === "2026-12-01");
  const dec2 = blocks.find((block) => block.date === "2026-12-02");
  if (dec1 && dec2) {
    const differences = dec1.balances.map((balance, index) => {
      if (balance === null || dec2.balances[index] === null) return 0;
      const dayFlow = dec1.transactions
        .filter((transaction) => transaction.account_code === accountCodesInSheetOrder[index])
        .reduce((sum, transaction) => sum + transaction.amount, 0);
      return Math.round((dec2.balances[index]! - (balance + dayFlow)) * 100) / 100;
    });
    if (differences.some((difference) => Math.abs(difference) > 0.02)) {
      warnings.push(
        `Soldurile din 1–2 decembrie nu se reconciliază pentru toate conturile; diferențe: ${differences.map((value) => value.toFixed(2)).join(", ")} RON în ordinea ING, BT, Cash, Revolut. Tranzacțiile vor fi importate fără ajustarea soldurilor.`,
      );
    }
  }

  if (duplicateCount > 0) {
    warnings.push(
      `${duplicateCount} tranzacții identice din secțiunea lunară și cea zilnică au fost importate o singură dată.`,
    );
  }

  return {
    openingBalances,
    entries,
    snapshots,
    warnings,
    duplicateCount,
    plannedCount: entries.filter((entry) => entry.is_planned).length,
  };
}
