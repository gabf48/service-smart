export const FINANCE_ACCOUNTS = [
  { code: "ing", label: "ING" },
  { code: "bt", label: "BT" },
  { code: "revolut", label: "Revolut" },
  { code: "cash", label: "Cash" },
] as const;

export type FinanceAccountCode = string;

export interface FinanceAccount {
  code: FinanceAccountCode;
  label: string;
  is_active: boolean;
  sort_order: number;
}
export type FinanceEntryType = "income" | "expense" | "transfer";
export type FinanceRecurrenceFrequency = "daily" | "monthly";
export type FinanceCategory = string;

export interface FinanceCategoryOption {
  code: FinanceCategory;
  label: string;
  sort_order: number;
}

export const FINANCE_CATEGORIES: FinanceCategoryOption[] = [
  { code: "food", label: "Mâncare", sort_order: 0 },
  { code: "fuel", label: "Combustibil", sort_order: 1 },
  { code: "housing", label: "Locuință / facturi", sort_order: 2 },
  { code: "transport", label: "Transport", sort_order: 3 },
  { code: "health", label: "Sănătate", sort_order: 4 },
  { code: "subscriptions", label: "Abonamente", sort_order: 5 },
  { code: "shopping", label: "Cumpărături", sort_order: 6 },
  { code: "income", label: "Venit", sort_order: 7 },
  { code: "other", label: "Altele", sort_order: 8 },
];

export interface FinanceEntry {
  id: string;
  entry_date: string;
  account_code: FinanceAccountCode;
  destination_account_code: FinanceAccountCode | null;
  entry_type: FinanceEntryType;
  title: string;
  amount: number;
  category: FinanceCategory;
  is_planned: boolean;
}

export interface FinanceRecurringPayment {
  id: string;
  account_code: FinanceAccountCode;
  entry_type: FinanceEntryType;
  title: string;
  amount: number;
  category: FinanceCategory;
  frequency: FinanceRecurrenceFrequency;
  payment_days: number[];
  payment_day: number;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
}

export interface FinanceOccurrenceOverride {
  id: string;
  recurring_payment_id: string;
  occurrence_date: string;
  actual_amount: number;
  moved_to_date?: string | null;
  account_code?: FinanceAccountCode | null;
  deleted?: boolean;
}

export interface FinanceBalanceSnapshot {
  id: string;
  snapshot_date: string;
  snapshot_kind: "daily" | "monthly";
  account_code: FinanceAccountCode;
  balance: number;
}

export interface FinanceActivity {
  id: string;
  date: string;
  account_code: FinanceAccountCode;
  destination_account_code?: FinanceAccountCode | null;
  entry_type: FinanceEntryType;
  title: string;
  amount: number;
  category: FinanceCategory;
  planned: boolean;
  recurring_payment_id?: string;
  base_amount?: number;
  overridden?: boolean;
  moved_from_date?: string | null;
}

export type OpeningBalances = Record<string, string>;
