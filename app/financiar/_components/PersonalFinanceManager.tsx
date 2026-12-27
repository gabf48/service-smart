"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/app/context/useAuth";
import {
  FINANCE_ACCOUNTS as DEFAULT_FINANCE_ACCOUNTS,
  FINANCE_CATEGORIES as DEFAULT_FINANCE_CATEGORIES,
  type FinanceAccount,
  type FinanceAccountCode,
  type FinanceActivity,
  type FinanceBalanceSnapshot,
  type FinanceCategory,
  type FinanceCategoryOption,
  type FinanceEntry,
  type FinanceEntryType,
  type FinanceOccurrenceOverride,
  type FinanceRecurrenceFrequency,
  type FinanceRecurringPayment,
  type OpeningBalances,
} from "../_types/personalFinance";
import { getDateRange, getFinanceActivities, signedAmount } from "../_utils/financeCalendar";
import {
  parseFinanceCsv,
  type FinanceCsvImportPreview,
} from "../_utils/financeCsvImport";

const FINANCE_START = "2026-12-01";
const FINANCE_END = "2027-12-31";

const CALENDAR_MONTHS = [
  { value: "2026-12", label: "Decembrie 2026" },
  { value: "2027-01", label: "Ianuarie 2027" },
  { value: "2027-02", label: "Februarie 2027" },
  { value: "2027-03", label: "Martie 2027" },
  { value: "2027-04", label: "Aprilie 2027" },
  { value: "2027-05", label: "Mai 2027" },
  { value: "2027-06", label: "Iunie 2027" },
  { value: "2027-07", label: "Iulie 2027" },
  { value: "2027-08", label: "August 2027" },
  { value: "2027-09", label: "Septembrie 2027" },
  { value: "2027-10", label: "Octombrie 2027" },
  { value: "2027-11", label: "Noiembrie 2027" },
  { value: "2027-12", label: "Decembrie 2027" },
];

const DEFAULT_BALANCES: OpeningBalances = {
  ing: "0",
  bt: "0",
  revolut: "0",
  cash: "0",
};

interface RecurringDraft {
  id?: string;
  title: string;
  account_code: FinanceAccountCode;
  entry_type: FinanceEntryType;
  amount: string;
  category: FinanceCategory;
  frequency: FinanceRecurrenceFrequency;
  payment_days: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

interface EntryDraft {
  id?: string;
  title: string;
  account_code: FinanceAccountCode;
  destination_account_code: string;
  entry_type: FinanceEntryType;
  amount: string;
  category: FinanceCategory;
  entry_date: string;
  is_planned: boolean;
}

interface OverrideDraft {
  recurring_payment_id: string;
  occurrence_date: string;
  title: string;
  base_amount: number;
  actual_amount: string;
  moved_to_date: string;
  account_code: FinanceAccountCode;
  base_account_code: FinanceAccountCode;
}

interface DailyProjection {
  date: string;
  activities: FinanceActivity[];
  flow: Record<FinanceAccountCode, number>;
  startBalance: Record<FinanceAccountCode, number>;
  actualBalance: Record<FinanceAccountCode, number>;
  balance: Record<FinanceAccountCode, number>;
  snapshots: FinanceBalanceSnapshot[];
}

interface FinanceImportDraft {
  file_name: string;
  fingerprint: string;
  preview: FinanceCsvImportPreview;
}

interface AccountDraft {
  code?: string;
  label: string;
  is_active: boolean;
}

interface CategoryDraft {
  code?: string;
  label: string;
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("ro-RO", {
    style: "currency",
    currency: "RON",
  }).format(value);
}

function formatPercentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? "0%" : "+100%";
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(change);
  return `${rounded >= 0 ? "+" : ""}${rounded}%`;
}

function getCategoryLabel(category: FinanceCategory, categories: FinanceCategoryOption[] = DEFAULT_FINANCE_CATEGORIES) {
  return categories.find((item) => item.code === category)?.label ?? category;
}

function formatDate(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("ro-RO", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

const ACCOUNT_BALANCE_CLASS: Record<string, string> = {
  ing: "border-orange-400/50 bg-orange-400/[0.06]",
  bt: "border-yellow-400/50 bg-yellow-400/[0.06]",
  revolut: "border-sky-400/50 bg-sky-400/[0.06]",
  cash: "border-emerald-400/50 bg-emerald-400/[0.06]",
};

function accountBalanceClass(code: string) {
  return ACCOUNT_BALANCE_CLASS[code] ?? "border-white/10 bg-white/[0.04]";
}

function getLocalDate() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function parsePositiveAmount(value: string) {
  return Number(value.trim().replace(",", ".").replace(/[^0-9.]/g, ""));
}

function newRecurringDraft(): RecurringDraft {
  return {
    title: "",
    account_code: "ing",
    entry_type: "expense",
    amount: "",
    category: "food",
    frequency: "monthly",
    payment_days: "1",
    start_date: FINANCE_START,
    end_date: "",
    is_active: true,
  };
}

function newEntryDraft(): EntryDraft {
  return {
    title: "",
    account_code: "ing",
    destination_account_code: "",
    entry_type: "expense",
    amount: "",
    category: "food",
    entry_date: getLocalDate(),
    is_planned: false,
  };
}

function parsePaymentDays(value: string) {
  return [...new Set(
    value
      .split(",")
      .map((day) => day.trim())
      .filter(Boolean)
      .map(Number),
  )].sort((a, b) => a - b);
}

export function PersonalFinanceManager() {
  const { user } = useAuth();
  const userId = user?.id;
  const [financeAccounts, setFinanceAccounts] = useState<FinanceAccount[]>(
    DEFAULT_FINANCE_ACCOUNTS.map((account, index) => ({
      code: account.code,
      label: account.label,
      is_active: true,
      sort_order: index,
    })),
  );
  const FINANCE_ACCOUNTS = useMemo(
    () => financeAccounts.filter((account) => account.is_active).sort((a, b) => a.sort_order - b.sort_order),
    [financeAccounts],
  );
  const [accounts, setAccounts] = useState<OpeningBalances>(DEFAULT_BALANCES);
  const [financeCategories, setFinanceCategories] = useState<FinanceCategoryOption[]>(DEFAULT_FINANCE_CATEGORIES);
  const [entries, setEntries] = useState<FinanceEntry[]>([]);
  const [recurringPayments, setRecurringPayments] = useState<FinanceRecurringPayment[]>([]);
  const [occurrenceOverrides, setOccurrenceOverrides] = useState<FinanceOccurrenceOverride[]>([]);
  const [balanceSnapshots, setBalanceSnapshots] = useState<FinanceBalanceSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingBalances, setSavingBalances] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);
  const [savingRecurring, setSavingRecurring] = useState(false);
  const [savingOverride, setSavingOverride] = useState(false);
  const [movingEntryId, setMovingEntryId] = useState<string | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{ message: string; onConfirm: () => void } | null>(null);
  const [selectedMonths, setSelectedMonths] = useState<string[]>(["2026-12"]);
  const [monthsMenuOpen, setMonthsMenuOpen] = useState(false);
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set(["2026-12"]));
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [accountFilter, setAccountFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [entryTypeFilter, setEntryTypeFilter] = useState<FinanceEntryType | "all">("all");
  const [recurringDraft, setRecurringDraft] = useState<RecurringDraft | null>(null);
  const [entryDraft, setEntryDraft] = useState<EntryDraft | null>(null);
  const [overrideDraft, setOverrideDraft] = useState<OverrideDraft | null>(null);
  const [importDraft, setImportDraft] = useState<FinanceImportDraft | null>(null);
  const [accountDraft, setAccountDraft] = useState<AccountDraft | null>(null);
  const [categoryDraft, setCategoryDraft] = useState<CategoryDraft | null>(null);

  const loadFinance = useCallback(async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);
    const [accountResult, entryResult, recurringResult, overrideResult, snapshotResult, categoryResult] = await Promise.all([
      supabase
        .from("personal_finance_accounts")
        .select("account_code, opening_balance, label, is_active, sort_order")
        .eq("user_id", userId),
      supabase
        .from("personal_finance_entries")
        .select("id, entry_date, account_code, destination_account_code, entry_type, title, amount, category, is_planned")
        .eq("user_id", userId)
        .gte("entry_date", FINANCE_START)
        .lte("entry_date", FINANCE_END)
        .order("entry_date", { ascending: true }),
      supabase
        .from("personal_finance_recurring_payments")
        .select("id, account_code, entry_type, title, amount, category, frequency, payment_days, payment_day, start_date, end_date, is_active")
        .eq("user_id", userId)
        .order("payment_day", { ascending: true }),
      supabase
        .from("personal_finance_occurrence_overrides")
        .select("id, recurring_payment_id, occurrence_date, actual_amount, moved_to_date, account_code, deleted")
        .eq("user_id", userId),
      supabase
        .from("personal_finance_balance_snapshots")
        .select("id, snapshot_date, snapshot_kind, account_code, balance")
        .eq("user_id", userId)
        .order("snapshot_date", { ascending: true }),
      supabase
        .from("personal_finance_categories")
        .select("category_code, label, sort_order")
        .eq("user_id", userId)
        .order("sort_order", { ascending: true }),
    ]);

    const queryError =
      accountResult.error ||
      entryResult.error ||
      recurringResult.error ||
      overrideResult.error ||
      snapshotResult.error ||
      categoryResult.error;
    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }

    const loadedBalances = { ...DEFAULT_BALANCES };
    const loadedAccounts: FinanceAccount[] = [];
    for (const account of accountResult.data ?? []) {
      loadedBalances[account.account_code as FinanceAccountCode] = String(account.opening_balance);
      loadedAccounts.push({
        code: account.account_code as FinanceAccountCode,
        label: typeof account.label === "string" && account.label.trim() ? account.label : (
          DEFAULT_FINANCE_ACCOUNTS.find((item) => item.code === account.account_code)?.label ?? account.account_code
        ),
        is_active: account.is_active !== false,
        sort_order: typeof account.sort_order === "number" ? account.sort_order : loadedAccounts.length,
      });
    }

    if (loadedAccounts.length === 0) {
      loadedAccounts.push(
        ...DEFAULT_FINANCE_ACCOUNTS.map((account, index) => ({
          code: account.code,
          label: account.label,
          is_active: true,
          sort_order: index,
        })),
      );
    }

    setAccounts(loadedBalances);
    setFinanceAccounts(loadedAccounts.sort((a, b) => a.sort_order - b.sort_order));
    setEntries(
      (entryResult.data ?? []).map((entry) => ({
        ...entry,
        amount: Number(entry.amount),
      })) as FinanceEntry[],
    );
    setRecurringPayments(
      (recurringResult.data ?? []).map((payment) => ({
        ...payment,
        amount: Number(payment.amount),
      })) as FinanceRecurringPayment[],
    );
    setOccurrenceOverrides(
      (overrideResult.data ?? []).map((override) => ({
        ...override,
        actual_amount: Number(override.actual_amount),
      })) as FinanceOccurrenceOverride[],
    );
    setBalanceSnapshots(
      (snapshotResult.data ?? []).map((snapshot) => ({
        ...snapshot,
        balance: Number(snapshot.balance),
      })) as FinanceBalanceSnapshot[],
    );
    if ((categoryResult.data ?? []).length === 0) {
      const defaultRows = DEFAULT_FINANCE_CATEGORIES.map((category) => ({
        user_id: userId,
        category_code: category.code,
        label: category.label,
        sort_order: category.sort_order,
      }));
      const { error: seedError } = await supabase
        .from("personal_finance_categories")
        .upsert(defaultRows, { onConflict: "user_id,category_code" });
      if (seedError) {
        setError(seedError.message);
        setLoading(false);
        return;
      }
      setFinanceCategories(DEFAULT_FINANCE_CATEGORIES);
    } else {
      setFinanceCategories(categoryResult.data.map((category) => ({
        code: category.category_code,
        label: category.label,
        sort_order: category.sort_order,
      })));
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFinance();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadFinance]);

  useEffect(() => {
    if (!selectedDayDate) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedDayDate(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedDayDate]);

  useEffect(() => {
    if (!entryDraft) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !savingEntry) setEntryDraft(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [entryDraft, savingEntry]);

  const activities = useMemo(
    () => getFinanceActivities(
      FINANCE_START,
      FINANCE_END,
      entries,
      recurringPayments,
      occurrenceOverrides,
    ),
    [entries, occurrenceOverrides, recurringPayments],
  );

  const dailyProjections = useMemo(() => {
    const byDate = new Map<string, FinanceActivity[]>();
    for (const activity of activities) {
      const dayActivities = byDate.get(activity.date) ?? [];
      dayActivities.push(activity);
      byDate.set(activity.date, dayActivities);
    }

    const currentBalance = {} as Record<FinanceAccountCode, number>;
    for (const account of FINANCE_ACCOUNTS) {
      currentBalance[account.code] = Number(accounts[account.code]) || 0;
    }

    // Latest explicitly entered balance ("sold actual") per account, carried
    // forward: snapshots are the source of truth once they exist.
    const actualByDate = {} as Record<string, Record<FinanceAccountCode, number>>;
    const latestActual = { ...currentBalance };
    const snapshotsByDate = new Map<string, FinanceBalanceSnapshot[]>();
    for (const snapshot of balanceSnapshots) {
      const daySnapshots = snapshotsByDate.get(snapshot.snapshot_date) ?? [];
      daySnapshots.push(snapshot);
      snapshotsByDate.set(snapshot.snapshot_date, daySnapshots);
    }
    for (const date of getDateRange(FINANCE_START, FINANCE_END)) {
      for (const snapshot of snapshotsByDate.get(date) ?? []) {
        latestActual[snapshot.account_code] = Number(snapshot.balance);
      }
      actualByDate[date] = { ...latestActual };
    }

    return getDateRange(FINANCE_START, FINANCE_END).map((date): DailyProjection => {
      const dayActivities = byDate.get(date) ?? [];
      const startBalance = { ...currentBalance };
      const flow = {} as Record<FinanceAccountCode, number>;
      for (const account of FINANCE_ACCOUNTS) {
        flow[account.code] = 0;
      }

      for (const activity of dayActivities) {
        if (activity.entry_type === "transfer" && activity.destination_account_code) {
          flow[activity.account_code] -= activity.amount;
          if (flow[activity.destination_account_code] !== undefined) {
            flow[activity.destination_account_code] += activity.amount;
          }
        } else {
          flow[activity.account_code] += signedAmount(activity);
        }
      }

      for (const account of FINANCE_ACCOUNTS) {
        currentBalance[account.code] += flow[account.code];
      }

      return {
        date,
        activities: dayActivities,
        flow,
        startBalance,
        balance: { ...currentBalance },
        actualBalance: actualByDate[date],
        snapshots: balanceSnapshots.filter((snapshot) => snapshot.snapshot_date === date),
      };
    });
  }, [activities, accounts, balanceSnapshots, FINANCE_ACCOUNTS]);

  const visibleDays = useMemo(
    () => selectedMonths.length === 0
      ? dailyProjections
      : dailyProjections.filter((day) => selectedMonths.includes(day.date.slice(0, 7))),
    [dailyProjections, selectedMonths],
  );

  // Representative month for comparisons: the latest selected month, or the
  // last month of the full range when everything is selected.
  const trendMonth = useMemo(() =>
    selectedMonths.length
      ? [...selectedMonths].sort()[selectedMonths.length - 1]
      : FINANCE_END.slice(0, 7),
    [selectedMonths]);

  const periodLabel = selectedMonths.length === 0
    ? "Toate lunile"
    : selectedMonths.length === 1
      ? CALENDAR_MONTHS.find((month) => month.value === selectedMonths[0])?.label ?? selectedMonths[0]
      : `${selectedMonths.length} luni selectate`;

  const trendMonthLabel = CALENDAR_MONTHS.find((month) => month.value === trendMonth)?.label ?? trendMonth;

  const visibleMonthGroups = useMemo(() => {
    const groups = new Map<string, DailyProjection[]>();
    for (const day of visibleDays) {
      const month = day.date.slice(0, 7);
      const days = groups.get(month) ?? [];
      days.push(day);
      groups.set(month, days);
    }
    return [...groups.entries()].map(([month, days]) => ({ month, days }));
  }, [visibleDays]);

  const visibleMonthCategoryTotals = useMemo(() => {
    const totals = new Map<string, { food: number; fuel: number; elapsedFoodAverage: number }>();
    const today = getLocalDate();

    for (const { month, days } of visibleMonthGroups) {
      let food = 0;
      let fuel = 0;
      let elapsedFood = 0;
      let elapsedDays = 0;

      for (const day of days) {
        const dayFood = day.activities
          .filter((activity) => !activity.planned && activity.entry_type === "expense" && activity.category === "food")
          .reduce((total, activity) => total + activity.amount, 0);
        const dayFuel = day.activities
          .filter((activity) => !activity.planned && activity.entry_type === "expense" && activity.category === "fuel")
          .reduce((total, activity) => total + activity.amount, 0);

        food += dayFood;
        fuel += dayFuel;
        if (day.date <= today) {
          elapsedFood += dayFood;
          elapsedDays += 1;
        }
      }

      totals.set(month, {
        food,
        fuel,
        elapsedFoodAverage: elapsedDays > 0 ? elapsedFood / elapsedDays : 0,
      });
    }

    return totals;
  }, [visibleMonthGroups]);

  const categoryTotals = useMemo(() => {
    const totals = new Map<FinanceCategory, { actual: number; planned: number }>();
    for (const category of financeCategories) totals.set(category.code, { actual: 0, planned: 0 });

    for (const day of visibleDays) {
      for (const activity of day.activities) {
        if (activity.entry_type !== "expense") continue;
        const categoryTotal = totals.get(activity.category) ?? { actual: 0, planned: 0 };
        if (activity.planned) categoryTotal.planned += activity.amount;
        else categoryTotal.actual += activity.amount;
        totals.set(activity.category, categoryTotal);
      }
    }

    return totals;
  }, [visibleDays, financeCategories]);

  const accountTotals = useMemo(() => {
    const totals = {} as Record<FinanceAccountCode, { income: number; expense: number }>;
    for (const account of FINANCE_ACCOUNTS) {
      totals[account.code] = { income: 0, expense: 0 };
    }
    for (const day of visibleDays) {
      for (const activity of day.activities) {
        if (activity.entry_type === "income") {
          totals[activity.account_code].income += activity.amount;
        } else {
          totals[activity.account_code].expense += activity.amount;
        }
      }
    }
    return totals;
  }, [visibleDays, FINANCE_ACCOUNTS]);

  const topSummary = useMemo(() => {
    const today = getLocalDate();
    const endBalances = dailyProjections[dailyProjections.length - 1]?.balance;
    let actualBalance = FINANCE_ACCOUNTS.reduce(
      (total, account) => total + (Number(accounts[account.code]) || 0),
      0,
    );
    let actualIncome = 0;
    let actualExpenses = 0;
    let plannedIncome = 0;
    let plannedExpenses = 0;

    for (const activity of activities) {
      if (!activity.planned && activity.date <= today) {
        actualBalance += signedAmount(activity);
      }
    }

    for (const day of visibleDays) {
      for (const activity of day.activities) {
        if (activity.entry_type === "income") {
          if (activity.planned) plannedIncome += activity.amount;
          else actualIncome += activity.amount;
        } else if (activity.planned) {
          plannedExpenses += activity.amount;
        } else {
          actualExpenses += activity.amount;
        }
      }
    }

    return {
      actualBalance,
      projectedBalance: endBalances
        ? FINANCE_ACCOUNTS.reduce((total, account) => total + (endBalances[account.code] ?? 0), 0)
        : actualBalance,
      actualIncome,
      plannedIncome,
      actualExpenses,
      plannedExpenses,
    };
  }, [activities, accounts, dailyProjections, visibleDays, FINANCE_ACCOUNTS]);

  const activeTransactionFilters =
    accountFilter !== "all" || categoryFilter !== "all" || entryTypeFilter !== "all";
  const getFilteredActivities = (day: DailyProjection) => day.activities.filter((activity) =>
    (accountFilter === "all" || activity.account_code === accountFilter || activity.destination_account_code === accountFilter) &&
    (categoryFilter === "all" || (activity.entry_type !== "transfer" && activity.category === categoryFilter)) &&
    (entryTypeFilter === "all" || activity.entry_type === entryTypeFilter),
  );

  const getAccountActivities = (activities: FinanceActivity[], accountCode: string) =>
    activities.filter((activity) => activity.account_code === accountCode || activity.destination_account_code === accountCode);

  const getAccountActivityFlow = (activity: FinanceActivity, accountCode: string) =>
    activity.entry_type === "transfer"
      ? activity.destination_account_code === accountCode ? activity.amount : -activity.amount
      : signedAmount(activity);

  const transferLabel = (activity: FinanceActivity) => {
    const fromLabel = FINANCE_ACCOUNTS.find((account) => account.code === activity.account_code)?.label ?? activity.account_code;
    const toLabel = activity.destination_account_code
      ? FINANCE_ACCOUNTS.find((account) => account.code === activity.destination_account_code)?.label ?? activity.destination_account_code
      : "—";
    return `Transfer ${fromLabel} → ${toLabel}`;
  };

  const monthlyTrend = useMemo(() => {
    const previousDate = new Date(`${trendMonth}-01T12:00:00Z`);
    previousDate.setUTCMonth(previousDate.getUTCMonth() - 1);
    const previousMonth = previousDate.toISOString().slice(0, 7);

    const summarize = (month: string) => {
      let income = 0;
      let expense = 0;
      const categories = {} as Record<FinanceCategory, number>;
      for (const category of financeCategories) categories[category.code] = 0;

      for (const activity of activities) {
        if (activity.date.slice(0, 7) !== month || activity.planned) continue;
        if (activity.entry_type === "income") income += activity.amount;
        else if (activity.entry_type === "expense") {
          expense += activity.amount;
          categories[activity.category] = (categories[activity.category] ?? 0) + activity.amount;
        }
      }

      return { income, expense, categories };
    };

    return {
      previousMonth,
      current: summarize(trendMonth),
      previous: summarize(previousMonth),
    };
  }, [activities, trendMonth, financeCategories]);

  const elapsedDays = visibleDays.filter((day) => day.date <= getLocalDate()).length;
  const foodTotals = categoryTotals.get("food") ?? { actual: 0, planned: 0 };
  const fuelTotals = categoryTotals.get("fuel") ?? { actual: 0, planned: 0 };

  const saveAccount = async () => {
    if (!user?.id || !accountDraft) return;
    const label = accountDraft.label.trim();
    if (!label) {
      setError("Introdu un nume pentru card.");
      return;
    }

    const code = accountDraft.code ?? `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const existing = financeAccounts.find((account) => account.code === code);
    const nextSortOrder = existing?.sort_order ?? financeAccounts.length;

    setSavingBalances(true);
    setError(null);
    const { error: saveError } = await supabase
      .from("personal_finance_accounts")
      .upsert({
        user_id: user.id,
        account_code: code,
        opening_balance: Number(accounts[code] ?? 0),
        label,
        is_active: accountDraft.is_active,
        sort_order: nextSortOrder,
      }, { onConflict: "user_id,account_code" });
    setSavingBalances(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    setAccounts((current) => ({ ...current, [code]: current[code] ?? "0" }));
    setFinanceAccounts((current) => {
      const next = existing
        ? current.map((account) => account.code === code ? { ...account, label, is_active: accountDraft.is_active } : account)
        : [...current, { code, label, is_active: accountDraft.is_active, sort_order: nextSortOrder }];
      return next.sort((a, b) => a.sort_order - b.sort_order);
    });
    setAccountDraft(null);
    setNotice(existing ? "Cardul a fost actualizat." : "Cardul a fost adăugat.");
  };

  const saveOpeningBalances = async () => {
    if (!user?.id) return;
    const rows = FINANCE_ACCOUNTS.map(({ code }) => ({
      user_id: user.id,
      account_code: code,
      opening_balance: Number(accounts[code]),
      label: financeAccounts.find((account) => account.code === code)?.label ?? code,
      is_active: true,
      sort_order: financeAccounts.findIndex((account) => account.code === code),
    }));

    if (rows.some((row) => !Number.isFinite(row.opening_balance))) {
      setError("Introdu solduri valide pentru toate conturile.");
      return;
    }

    setSavingBalances(true);
    setError(null);
    const { error: saveError } = await supabase
      .from("personal_finance_accounts")
      .upsert(rows, { onConflict: "user_id,account_code" });
    setSavingBalances(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    setNotice("Soldurile inițiale au fost salvate.");
  };

  const saveCategory = async () => {
    if (!user?.id || !categoryDraft) return;
    const label = categoryDraft.label.trim();
    if (!label) {
      setError("Introdu un nume pentru categorie.");
      return;
    }
    if (financeCategories.some((category) =>
      category.label.localeCompare(label, "ro", { sensitivity: "base" }) === 0 &&
      category.code !== categoryDraft.code
    )) {
      setError("Există deja o categorie cu acest nume.");
      return;
    }

    const code = categoryDraft.code ?? `${label
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "categorie"}-${Math.random().toString(36).slice(2, 6)}`;
    const existing = financeCategories.find((category) => category.code === code);
    const sortOrder = existing?.sort_order ?? financeCategories.length;

    setSavingCategory(true);
    setError(null);
    const { error: saveError } = await supabase
      .from("personal_finance_categories")
      .upsert({
        user_id: user.id,
        category_code: code,
        label,
        sort_order: sortOrder,
      }, { onConflict: "user_id,category_code" });
    setSavingCategory(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    setFinanceCategories((current) => {
      const next = existing
        ? current.map((category) => category.code === code ? { ...category, label } : category)
        : [...current, { code, label, sort_order: sortOrder }];
      return next.sort((a, b) => a.sort_order - b.sort_order);
    });
    setCategoryDraft(null);
    setNotice(existing ? "Categoria a fost actualizată." : "Categoria a fost adăugată.");
  };

  const deleteCategory = async (category: FinanceCategoryOption) => {
    if (!user?.id) return;
    if (["food", "fuel", "other"].includes(category.code)) {
      setError("Categoriile Mâncare, Combustibil și Altele sunt păstrate pentru rapoarte și importuri.");
      return;
    }
    requestConfirm(`Ștergi categoria „${category.label}"?`, () => void deleteCategoryConfirmed(category));
  };

  const deleteCategoryConfirmed = async (category: FinanceCategoryOption) => {
    if (!user?.id) return;
    setSavingCategory(true);
    setError(null);
    const [entryUsage, recurringUsage] = await Promise.all([
      supabase
        .from("personal_finance_entries")
        .select("id")
        .eq("user_id", user.id)
        .eq("category", category.code)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("personal_finance_recurring_payments")
        .select("id")
        .eq("user_id", user.id)
        .eq("category", category.code)
        .limit(1)
        .maybeSingle(),
    ]);
    if (entryUsage.error || recurringUsage.error) {
      setSavingCategory(false);
      setError(entryUsage.error?.message ?? recurringUsage.error?.message ?? "Nu s-a putut verifica folosirea categoriei.");
      return;
    }
    if (entryUsage.data || recurringUsage.data) {
      setSavingCategory(false);
      setError("Categoria este folosită de tranzacții sau plăți recurente. Schimbă-le categoria înainte de ștergere.");
      return;
    }

    const { error: deleteError } = await supabase
      .from("personal_finance_categories")
      .delete()
      .eq("user_id", user.id)
      .eq("category_code", category.code);
    setSavingCategory(false);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setFinanceCategories((current) => current.filter((item) => item.code !== category.code));
    setNotice(`Categoria „${category.label}” a fost ștearsă.`);
  };

  const saveEntry = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.id || !entryDraft || savingEntry) return;

    const amount = parsePositiveAmount(entryDraft.amount);
    if (!entryDraft.title.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Completează descrierea și o sumă mai mare decât zero.");
      return;
    }
    if (entryDraft.entry_date < FINANCE_START || entryDraft.entry_date > FINANCE_END) {
      setError("Tranzacția trebuie să fie între 1 decembrie 2026 și 31 decembrie 2027.");
      return;
    }
    if (entryDraft.entry_type === "transfer" && (!entryDraft.destination_account_code || entryDraft.destination_account_code === entryDraft.account_code)) {
      setError("Transferul are nevoie de un cont de destinație, diferit de contul sursă.");
      return;
    }

    setSavingEntry(true);
    setError(null);
    const entryPayload = {
        user_id: user.id,
        entry_date: entryDraft.entry_date,
        account_code: entryDraft.account_code,
        destination_account_code: entryDraft.entry_type === "transfer" ? entryDraft.destination_account_code : null,
        entry_type: entryDraft.entry_type,
        title: entryDraft.title.trim(),
        amount,
        category: entryDraft.entry_type === "transfer" ? "other" : entryDraft.category,
        is_planned: entryDraft.is_planned,
    };
    let result: { error: { message: string } | null };
    try {
      result = entryDraft.id
        ? await supabase
            .from("personal_finance_entries")
            .update(entryPayload)
            .eq("id", entryDraft.id)
            .eq("user_id", user.id)
        : await supabase
            .from("personal_finance_entries")
            .insert(entryPayload);
    } catch (saveError) {
      setSavingEntry(false);
      setError(saveError instanceof Error ? saveError.message : "Tranzacția nu a putut fi salvată.");
      return;
    }
    setSavingEntry(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setEntryDraft(null);
    setNotice(entryDraft.id ? "Tranzacția a fost actualizată." : "Tranzacția a fost adăugată.");
    await loadFinance();
  };

  const selectCsvFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !user?.id) return;

    setImportingCsv(true);
    setError(null);
    setNotice(null);
    try {
      const contents = await file.arrayBuffer();
      const digest = await window.crypto.subtle.digest("SHA-256", contents);
      const fingerprint = Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const { data: existingImport, error: importCheckError } = await supabase
        .from("personal_finance_imports")
        .select("id")
        .eq("user_id", user.id)
        .eq("file_fingerprint", fingerprint)
        .maybeSingle();

      if (importCheckError) throw new Error(importCheckError.message);
      if (existingImport) {
        setNotice("Acest fișier a fost deja importat în contul tău.");
        return;
      }

      const preview = parseFinanceCsv(new TextDecoder().decode(contents), {
        today: getLocalDate(),
        fingerprint,
      });
      setImportDraft({
        file_name: file.name,
        fingerprint,
        preview,
      });
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Fișierul CSV nu a putut fi citit.");
    } finally {
      setImportingCsv(false);
    }
  };

  const importCsvData = () => {
    if (!user?.id || !importDraft) return;
    const { preview } = importDraft;
    const plannedCount = preview.entries.filter((entry) => entry.is_planned).length;
    requestConfirm(
      `Importă ${preview.entries.length} tranzacții (${plannedCount} planificate) și ${preview.snapshots.length} solduri de referință din „${importDraft.file_name}"? Soldurile inițiale vor fi înlocuite cu cele din fișier; datele existente nu vor fi șterse.`,
      () => void importCsvConfirmed(),
    );
  };

  const importCsvConfirmed = async () => {
    if (!user?.id || !importDraft) return;
    const { preview } = importDraft;

    setImportingCsv(true);
    setError(null);
    setNotice(null);
    try {
      const openingBalanceRows = FINANCE_ACCOUNTS.map(({ code }) => ({
        user_id: user.id,
        account_code: code,
        opening_balance: Number(preview.openingBalances[code]),
      }));
      const { error: balanceError } = await supabase
        .from("personal_finance_accounts")
        .upsert(openingBalanceRows, { onConflict: "user_id,account_code" });
      if (balanceError) throw new Error(balanceError.message);

      const transactionRows = preview.entries.map((entry) => ({
        ...entry,
        user_id: user.id,
      }));
      for (let index = 0; index < transactionRows.length; index += 100) {
        const { error: entryError } = await supabase
          .from("personal_finance_entries")
          .upsert(transactionRows.slice(index, index + 100), {
            onConflict: "user_id,import_key",
          });
        if (entryError) throw new Error(entryError.message);
      }

      const snapshotRows = preview.snapshots.map((snapshot) => ({
        ...snapshot,
        user_id: user.id,
      }));
      for (let index = 0; index < snapshotRows.length; index += 100) {
        const { error: snapshotError } = await supabase
          .from("personal_finance_balance_snapshots")
          .upsert(snapshotRows.slice(index, index + 100), {
            onConflict: "user_id,snapshot_date,snapshot_kind,account_code",
          });
        if (snapshotError) throw new Error(snapshotError.message);
      }

      const { error: recordError } = await supabase
        .from("personal_finance_imports")
        .insert({
          user_id: user.id,
          file_fingerprint: importDraft.fingerprint,
          file_name: importDraft.file_name,
          transaction_count: preview.entries.length,
          snapshot_count: preview.snapshots.length,
        });
      if (recordError) throw new Error(recordError.message);

      setAccounts(preview.openingBalances);
      setImportDraft(null);
      setNotice(`Import finalizat: ${preview.entries.length} tranzacții și ${preview.snapshots.length} solduri de referință.`);
      await loadFinance();
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Importul CSV nu a putut fi finalizat.");
    } finally {
      setImportingCsv(false);
    }
  };

  const saveRecurringPayment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.id || !recurringDraft) return;

    const amount = Number(recurringDraft.amount);
    const paymentDays = recurringDraft.frequency === "monthly"
      ? parsePaymentDays(recurringDraft.payment_days)
      : [];
    if (!recurringDraft.title.trim() || !Number.isFinite(amount) || amount <= 0) {
      setError("Completează descrierea și o sumă mai mare decât zero.");
      return;
    }
    if (
      recurringDraft.frequency === "monthly" &&
      (
        paymentDays.length === 0 ||
        paymentDays.some((day) => !Number.isInteger(day) || day < 1 || day > 31)
      )
    ) {
      setError("Introdu una sau mai multe zile valide din lună, între 1 și 31.");
      return;
    }
    if (recurringDraft.end_date && recurringDraft.end_date < recurringDraft.start_date) {
      setError("Data de final nu poate fi înaintea datei de început.");
      return;
    }

    const payload = {
      title: recurringDraft.title.trim(),
      account_code: recurringDraft.account_code,
      entry_type: recurringDraft.entry_type,
      amount,
      category: recurringDraft.category,
      frequency: recurringDraft.frequency,
      payment_days: paymentDays,
      payment_day: paymentDays[0] ?? 1,
      start_date: recurringDraft.start_date,
      end_date: recurringDraft.end_date || null,
      is_active: recurringDraft.is_active,
    };

    setSavingRecurring(true);
    setError(null);
    const result = recurringDraft.id
      ? await supabase
          .from("personal_finance_recurring_payments")
          .update(payload)
          .eq("id", recurringDraft.id)
          .eq("user_id", user.id)
      : await supabase
          .from("personal_finance_recurring_payments")
          .insert({ ...payload, user_id: user.id });
    setSavingRecurring(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }

    setRecurringDraft(null);
    setNotice("Plata recurentă a fost salvată.");
    await loadFinance();
  };

  const saveOccurrenceOverride = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user?.id || !overrideDraft) return;

    const actualAmount = Number(overrideDraft.actual_amount);
    if (!Number.isFinite(actualAmount) || actualAmount < 0) {
      setError("Introdu o sumă validă; zero este permis pentru o zi fără cheltuială.");
      return;
    }

    const movedToDate = overrideDraft.moved_to_date === overrideDraft.occurrence_date
      ? ""
      : overrideDraft.moved_to_date;
    if (movedToDate && (movedToDate < FINANCE_START || movedToDate > FINANCE_END)) {
      setError("Data nouă trebuie să fie în intervalul estimărilor.");
      return;
    }

    setSavingOverride(true);
    setError(null);

    // When moving an occurrence to another date, drop any stale row pointing
    // at the old scheduled date so it does not linger there twice.
    const { error: clearError } = await supabase
      .from("personal_finance_occurrence_overrides")
      .delete()
      .eq("user_id", user.id)
      .eq("recurring_payment_id", overrideDraft.recurring_payment_id)
      .eq("moved_to_date", overrideDraft.occurrence_date);
    if (clearError) {
      setSavingOverride(false);
      setError(clearError.message);
      return;
    }

    const { error: saveError } = await supabase
      .from("personal_finance_occurrence_overrides")
      .upsert(
        {
          user_id: user.id,
          recurring_payment_id: overrideDraft.recurring_payment_id,
          occurrence_date: overrideDraft.occurrence_date,
          actual_amount: actualAmount,
          moved_to_date: movedToDate || null,
          account_code: overrideDraft.account_code === overrideDraft.base_account_code ? null : overrideDraft.account_code,
          deleted: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "recurring_payment_id,occurrence_date" },
      );
    setSavingOverride(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    setOverrideDraft(null);
    setNotice(movedToDate
      ? "Apariția a fost mutată pe data aleasă; recurența de bază a rămas neschimbată."
      : "Suma pentru această zi a fost actualizată; recurența de bază a rămas neschimbată.");
    await loadFinance();
  };

  const resetOccurrenceOverride = async () => {
    if (!user?.id || !overrideDraft) return;
    setSavingOverride(true);
    setError(null);
    const { error: deleteError } = await supabase
      .from("personal_finance_occurrence_overrides")
      .delete()
      .eq("user_id", user.id)
      .eq("recurring_payment_id", overrideDraft.recurring_payment_id)
      .eq("occurrence_date", overrideDraft.occurrence_date);
    setSavingOverride(false);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setOverrideDraft(null);
    setNotice("Estimarea recurentă a fost restabilită pentru această zi.");
    await loadFinance();
  };

  const deleteOccurrenceOverride = async (activity: FinanceActivity) => {
    if (!user?.id || !activity.recurring_payment_id) return;
    setSavingOverride(true);
    setError(null);
    const { error: saveError } = await supabase
      .from("personal_finance_occurrence_overrides")
      .upsert(
        {
          user_id: user.id,
          recurring_payment_id: activity.recurring_payment_id,
          occurrence_date: activity.moved_from_date ?? activity.date,
          actual_amount: activity.base_amount ?? activity.amount,
          moved_to_date: null,
          deleted: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "recurring_payment_id,occurrence_date" },
      );
    setSavingOverride(false);

    if (saveError) {
      setError(saveError.message);
      return;
    }

    setOverrideDraft(null);
    setNotice("Apariția a fost anulată; recurența de bază a rămas neschimbată.");
    await loadFinance();
  };

  const moveEntryToAccount = async (entryId: string, accountCode: FinanceAccountCode) => {
    if (!user?.id) return;

    setMovingEntryId(entryId);
    setError(null);
    const { error: moveError } = await supabase
      .from("personal_finance_entries")
      .update({ account_code: accountCode })
      .eq("id", entryId)
      .eq("user_id", user.id);
    setMovingEntryId(null);

    if (moveError) {
      setError(moveError.message);
      return;
    }

    const accountLabel = FINANCE_ACCOUNTS.find((account) => account.code === accountCode)?.label ?? accountCode;
    setNotice(`Tranzacția a fost mutată pe ${accountLabel}.`);
    await loadFinance();
  };

  const requestConfirm = (message: string, onConfirm: () => void) => {
    setConfirmState({ message, onConfirm });
  };

  const deleteEntry = async (entryId: string) => {
    if (!user?.id) return;
    const { error: deleteError } = await supabase
      .from("personal_finance_entries")
      .delete()
      .eq("id", entryId)
      .eq("user_id", user.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setNotice("Tranzacția a fost ștearsă.");
    await loadFinance();
  };

  const deleteRecurringPayment = async (paymentId: string) => {
    if (!user?.id) return;
    const { error: deleteError } = await supabase
      .from("personal_finance_recurring_payments")
      .delete()
      .eq("id", paymentId)
      .eq("user_id", user.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setNotice("Plata recurentă a fost ștearsă.");
    await loadFinance();
  };

  const toggleMonth = (month: string) => {
    setExpandedMonths((current) => {
      const next = new Set(current);
      if (next.has(month)) next.delete(month);
      else next.add(month);
      return next;
    });
  };

  const expandVisibleMonths = () => {
    setExpandedMonths(new Set(visibleMonthGroups.map((group) => group.month)));
  };

  const collapseVisibleMonths = () => {
    setExpandedMonths(new Set());
  };

  const toggleDay = (date: string) => {
    setExpandedDays((current) => {
      const next = new Set(current);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });
  };

  const projectedEndBalances = dailyProjections[dailyProjections.length - 1]?.balance;
  const selectedDay = selectedDayDate
    ? dailyProjections.find((day) => day.date === selectedDayDate) ?? null
    : null;
  const selectedDayActivities = selectedDay ? getFilteredActivities(selectedDay) : [];

  return (
    <div className="space-bg min-h-dvh text-white">
      <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-8 sm:px-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
              Planificare personală
            </p>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Finanțele mele · dec. 2026 – dec. 2027</h1>
            <p className="mt-2 max-w-3xl text-sm text-white/65">
              Planifică tranzacții și plăți recurente din decembrie 2026 până la finalul
              lui 2027. Estimările pornesc de la soldurile inițiale din 1 decembrie 2026.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/financiar/statistici"
              className="rounded-lg border border-cyan-300/30 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/10"
            >
              Statistici →
            </Link>
            <label className="cursor-pointer rounded-xl border border-emerald-300/30 bg-emerald-400/10 px-4 py-2.5 text-sm font-semibold text-emerald-100 hover:bg-emerald-400/15">
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={importingCsv}
                onChange={(event) => void selectCsvFile(event)}
                className="sr-only"
              />
              {importingCsv ? "Se citește CSV-ul..." : "Importă CSV"}
            </label>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setEntryDraft(newEntryDraft());
                setRecurringDraft(null);
                setOverrideDraft(null);
              }}
              className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/15"
            >
              + Tranzacție
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setRecurringDraft(newRecurringDraft());
                setEntryDraft(null);
                setOverrideDraft(null);
              }}
              className="rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400"
            >
              + Plată recurentă
            </button>
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-300/15 bg-cyan-400/[0.045] px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-cyan-100">Perioada analizată</p>
            <p className="mt-0.5 text-xs text-white/45">Actualizează sumarul, graficele și calendarul.</p>
          </div>
          <div className="relative">
            <button
              type="button"
              aria-label="Perioada analizată"
              aria-expanded={monthsMenuOpen}
              onClick={() => setMonthsMenuOpen((open) => !open)}
              className="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white hover:border-cyan-300/30"
            >
              {periodLabel} ▾
            </button>
            {monthsMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMonthsMenuOpen(false)} aria-hidden="true" />
                <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-xl border border-white/10 bg-slate-950 p-2 shadow-2xl">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/5">
                    <input
                      type="checkbox"
                      checked={selectedMonths.length === 0}
                      onChange={(event) => {
                        const next = event.target.checked ? [] : ["2026-12"];
                        setSelectedMonths(next);
                        setExpandedMonths(new Set(next.length ? next : ["2026-12"]));
                      }}
                      className="accent-cyan-400"
                    />
                    Toate lunile
                  </label>
                  <div className="my-1 border-t border-white/10" />
                  {CALENDAR_MONTHS.map((month) => (
                    <label key={month.value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/5">
                      <input
                        type="checkbox"
                        checked={selectedMonths.includes(month.value)}
                        onChange={(event) => {
                          const next = event.target.checked
                            ? [...selectedMonths, month.value]
                            : selectedMonths.filter((value) => value !== month.value);
                          setSelectedMonths(next);
                          setExpandedMonths(new Set(next.length ? next : ["2026-12"]));
                        }}
                        className="accent-cyan-400"
                      />
                      {month.label}
                    </label>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <section aria-label="Sumar financiar" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-400/[0.09] to-slate-950/80 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-cyan-100/65">Sold actual · azi</p>
            <p className={`mt-2 text-2xl font-bold ${topSummary.actualBalance >= 0 ? "text-white" : "text-rose-300"}`}>
              {formatMoney(topSummary.actualBalance)}
            </p>
            <p className="mt-1 text-xs text-white/40">Sold inițial + tranzacții efective</p>
          </article>
          <article className="rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-400/[0.08] to-slate-950/80 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-200/65">Sold proiectat</p>
            <p className="mt-2 text-2xl font-bold text-white">{formatMoney(topSummary.projectedBalance)}</p>
            <p className="mt-1 text-xs text-white/40">Estimare la 31 decembrie 2027</p>
          </article>
          <article className="rounded-2xl border border-emerald-300/15 bg-emerald-400/[0.035] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200/70">
              Intrări · {periodLabel}
            </p>
            <p className="mt-2 text-xl font-bold text-emerald-300">{formatMoney(topSummary.actualIncome)}</p>
            <p className="mt-1 text-xs text-emerald-100/55">Efectiv</p>
            <div className="mt-3 flex items-center justify-between border-t border-emerald-200/10 pt-2 text-xs">
              <span className="text-cyan-200/65">Planificat</span>
              <span className="font-semibold text-cyan-200">{formatMoney(topSummary.plannedIncome)}</span>
            </div>
          </article>
          <article className="rounded-2xl border border-rose-300/15 bg-rose-400/[0.035] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-200/70">
              Cheltuieli · {periodLabel}
            </p>
            <p className="mt-2 text-xl font-bold text-rose-300">{formatMoney(topSummary.actualExpenses)}</p>
            <p className="mt-1 text-xs text-rose-100/55">Efectiv</p>
            <div className="mt-3 flex items-center justify-between border-t border-rose-200/10 pt-2 text-xs">
              <span className="text-cyan-200/65">Planificat</span>
              <span className="font-semibold text-cyan-200">{formatMoney(topSummary.plannedExpenses)}</span>
            </div>
          </article>
        </section>

        {error && (
          <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            {notice}
          </div>
        )}

        {importDraft && (
          <section className="space-y-4 rounded-2xl border border-emerald-300/20 bg-slate-950/70 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">Previzualizare import · {importDraft.file_name}</h2>
                <p className="mt-1 text-sm text-white/55">
                  {importDraft.preview.entries.length} tranzacții · {importDraft.preview.plannedCount} planificate · {importDraft.preview.snapshots.length} solduri de referință
                  ({importDraft.preview.snapshots.filter((snapshot) => snapshot.snapshot_kind === "monthly").length} lunare).
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={() => void importCsvData()}
                  className="rounded-lg bg-emerald-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50"
                >
                  {importingCsv ? "Se importă..." : "Importă datele"}
                </button>
                <button type="button" onClick={() => setImportDraft(null)} className="rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/10">
                  Renunță
                </button>
              </div>
            </div>
            <div className="grid gap-2 text-xs sm:grid-cols-4">
              {FINANCE_ACCOUNTS.map((account) => (
                <div key={account.code} className="rounded-lg bg-white/[0.04] px-3 py-2">
                  <span className="text-white/45">{account.label} · {importDraft.preview.entries.filter((entry) => entry.account_code === account.code).length} tranzacții</span>
                  <span className="mt-1 block font-semibold">{formatMoney(Number(importDraft.preview.openingBalances[account.code]))}</span>
                  <span className="block text-white/40">sold inițial · {importDraft.preview.entries.filter((entry) => entry.account_code === account.code && entry.is_planned).length} planificate</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-amber-100/80">
              Datele viitoare vor fi importate ca planificate. Soldurile inițiale vor fi înlocuite; înregistrările existente nu vor fi șterse.
            </p>
            {importDraft.preview.warnings.length > 0 && (
              <ul className="space-y-1 rounded-lg border border-amber-300/20 bg-amber-300/[0.04] px-4 py-3 text-xs text-amber-100/80">
                {importDraft.preview.warnings.map((warning) => <li key={warning}>{warning}</li>)}
              </ul>
            )}
          </section>
        )}

        {entryDraft && (
          <div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:items-center sm:p-6"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !savingEntry) setEntryDraft(null);
            }}
          >
            <form
              onSubmit={saveEntry}
              role="dialog"
              aria-modal="true"
              aria-labelledby="finance-entry-title"
              className="grid max-h-[calc(100vh-1.5rem)] w-full max-w-4xl gap-4 overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 p-5 shadow-2xl md:grid-cols-6"
            >
            <div className="md:col-span-6">
              <h2 id="finance-entry-title" className="text-lg font-bold text-white">
                {entryDraft.id ? "Editează tranzacția" : "Adaugă tranzacție"}
              </h2>
              <p className="mt-1 text-xs text-white/50">
                {entryDraft.entry_type === "expense" && "Cheltuială negativă · suma se introduce fără semn; tipul stabilește semnul."}
                {entryDraft.entry_type === "income" && "Venit pozitiv · suma se introduce fără semn; tipul stabilește semnul."}
                {entryDraft.entry_type === "transfer" && "Transfer intern · suma se mută din contul sursă în contul destinație, fără efect asupra veniturilor și cheltuielilor."}
              </p>
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-white/60">Descriere</label>
              <input required value={entryDraft.title} onChange={(event) => setEntryDraft({ ...entryDraft, title: event.target.value })} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm" placeholder="Ex. Cumpărături" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Tip</label>
              <select value={entryDraft.entry_type} onChange={(event) => {
                const nextType = event.target.value as FinanceEntryType;
                const nextDestination = nextType === "transfer"
                  ? FINANCE_ACCOUNTS.find((account) => account.code !== entryDraft.account_code)?.code ?? ""
                  : entryDraft.destination_account_code;
                setEntryDraft({ ...entryDraft, entry_type: nextType, destination_account_code: nextDestination });
              }} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                <option value="expense">Cheltuială</option>
                <option value="income">Venit</option>
                <option value="transfer">Transfer intern</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">{entryDraft.entry_type === "transfer" ? "Cont sursă" : "Card / cont"}</label>
              <select value={entryDraft.account_code} onChange={(event) => {
                const nextAccount = event.target.value as FinanceAccountCode;
                setEntryDraft({
                  ...entryDraft,
                  account_code: nextAccount,
                  destination_account_code: entryDraft.destination_account_code === nextAccount
                    ? FINANCE_ACCOUNTS.find((account) => account.code !== nextAccount)?.code ?? ""
                    : entryDraft.destination_account_code,
                });
              }} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                {FINANCE_ACCOUNTS.map((account) => <option key={account.code} value={account.code}>{account.label}</option>)}
              </select>
            </div>
            {entryDraft.entry_type === "transfer" && (
              <div>
                <label className="mb-1 block text-xs text-white/60">Cont destinație</label>
                <select value={entryDraft.destination_account_code} onChange={(event) => setEntryDraft({ ...entryDraft, destination_account_code: event.target.value })} className="w-full rounded-lg border border-cyan-300/30 bg-slate-900 px-3 py-2 text-sm">
                  <option value="" disabled>Alege cont</option>
                  {FINANCE_ACCOUNTS.filter((account) => account.code !== entryDraft.account_code).map((account) => <option key={account.code} value={account.code}>{account.label}</option>)}
                </select>
              </div>
            )}
            {entryDraft.entry_type !== "transfer" && (
              <div>
                <label className="mb-1 block text-xs text-white/60">Categorie</label>
                <select value={entryDraft.category} onChange={(event) => setEntryDraft({ ...entryDraft, category: event.target.value as FinanceCategory })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                  {financeCategories.map((category) => <option key={category.code} value={category.code}>{category.label}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs text-white/60">Sumă (RON)</label>
              <input
                required
                type="text"
                inputMode="decimal"
                value={entryDraft.amount}
                onChange={(event) => setEntryDraft({ ...entryDraft, amount: event.target.value })}
                className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm"
                placeholder="Ex. 20"
                aria-describedby="finance-entry-sign-help"
              />
              <span id="finance-entry-sign-help" className="mt-1 block text-[10px] text-white/40">
                Introdu suma pozitivă; pentru cheltuieli se afișează automat cu minus.
              </span>
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Data</label>
              <input required type="date" min={FINANCE_START} max={FINANCE_END} value={entryDraft.entry_date} onChange={(event) => setEntryDraft({ ...entryDraft, entry_date: event.target.value, is_planned: event.target.value > getLocalDate() })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Stare</label>
              <select value={entryDraft.is_planned ? "planned" : "actual"} onChange={(event) => setEntryDraft({ ...entryDraft, is_planned: event.target.value === "planned" })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                <option value="actual">Efectiv</option>
                <option value="planned">Planificat</option>
              </select>
            </div>
            <div className="flex items-end gap-2 md:col-span-6">
              <button disabled={savingEntry} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">
                {savingEntry ? "Se salvează..." : entryDraft.id ? "Salvează modificările" : "Salvează tranzacția"}
              </button>
              <button type="button" onClick={() => setEntryDraft(null)} className="rounded-lg px-4 py-2 text-sm text-white/70 hover:bg-white/10">Anulează</button>
            </div>
            </form>
          </div>
        )}

        {recurringDraft && (
          <form onSubmit={saveRecurringPayment} className="grid gap-4 rounded-2xl border border-cyan-400/20 bg-slate-950/70 p-5 md:grid-cols-6">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-white/60">Denumire</label>
              <input required value={recurringDraft.title} onChange={(event) => setRecurringDraft({ ...recurringDraft, title: event.target.value })} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm" placeholder="Ex. Chirie" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Tip</label>
              <select value={recurringDraft.entry_type} onChange={(event) => setRecurringDraft({ ...recurringDraft, entry_type: event.target.value as FinanceEntryType })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                <option value="expense">Cheltuială</option>
                <option value="income">Venit</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Card / cont</label>
              <select value={recurringDraft.account_code} onChange={(event) => setRecurringDraft({ ...recurringDraft, account_code: event.target.value as FinanceAccountCode })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                {FINANCE_ACCOUNTS.map((account) => <option key={account.code} value={account.code}>{account.label}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Categorie</label>
              <select value={recurringDraft.category} onChange={(event) => setRecurringDraft({ ...recurringDraft, category: event.target.value as FinanceCategory })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                {financeCategories.map((category) => <option key={category.code} value={category.code}>{category.label}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Sumă (RON)</label>
              <input required type="number" min="0.01" step="0.01" value={recurringDraft.amount} onChange={(event) => setRecurringDraft({ ...recurringDraft, amount: event.target.value })} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Repetare</label>
              <select value={recurringDraft.frequency} onChange={(event) => setRecurringDraft({ ...recurringDraft, frequency: event.target.value as FinanceRecurrenceFrequency })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm">
                <option value="monthly">Lunar</option>
                <option value="daily">Zilnic</option>
              </select>
            </div>
            {recurringDraft.frequency === "monthly" && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs text-white/60">Zilele lunii</label>
                <input required value={recurringDraft.payment_days} onChange={(event) => setRecurringDraft({ ...recurringDraft, payment_days: event.target.value })} className="w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm" placeholder="Ex. 1, 15, 28" />
                <p className="mt-1 text-[11px] text-white/40">Poți seta mai multe zile, separate prin virgulă.</p>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs text-white/60">Începe la</label>
              <input required type="date" value={recurringDraft.start_date} onChange={(event) => setRecurringDraft({ ...recurringDraft, start_date: event.target.value })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs text-white/60">Se termină la (opțional)</label>
              <input type="date" value={recurringDraft.end_date} onChange={(event) => setRecurringDraft({ ...recurringDraft, end_date: event.target.value })} className="w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 self-end rounded-lg border border-white/10 px-3 py-2 text-sm">
              <input type="checkbox" checked={recurringDraft.is_active} onChange={(event) => setRecurringDraft({ ...recurringDraft, is_active: event.target.checked })} className="accent-cyan-400" />
              Activă
            </label>
            <div className="flex items-end gap-2 md:col-span-6">
              <button disabled={savingRecurring} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">
                {savingRecurring ? "Se salvează..." : recurringDraft.id ? "Salvează modificările" : "Adaugă plata"}
              </button>
              <button type="button" onClick={() => setRecurringDraft(null)} className="rounded-lg px-4 py-2 text-sm text-white/70 hover:bg-white/10">Anulează</button>
            </div>
          </form>
        )}

        {overrideDraft && (
          <div
            className="fixed inset-0 z-[75] flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:items-center sm:p-6"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !savingOverride) setOverrideDraft(null);
            }}
          >
            <form
              onSubmit={saveOccurrenceOverride}
              role="dialog"
              aria-modal="true"
              aria-labelledby="finance-override-title"
              className="w-full max-w-md rounded-2xl border border-amber-300/20 bg-slate-950 p-5 shadow-2xl"
            >
              <h2 id="finance-override-title" className="text-lg font-bold text-white">Editează apariția</h2>
              <p className="mt-1 text-xs leading-relaxed text-white/50">
                {overrideDraft.title} · programat {formatDate(overrideDraft.occurrence_date)} · estimat {formatMoney(overrideDraft.base_amount)}
                {overrideDraft.moved_to_date !== overrideDraft.occurrence_date && (
                  <span className="text-amber-200"> · mutată pe {formatDate(overrideDraft.moved_to_date)}</span>
                )}
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-white/60">
                  Suma reală (RON)
                  <input autoFocus required type="number" min="0" step="0.01" value={overrideDraft.actual_amount} onChange={(event) => setOverrideDraft({ ...overrideDraft, actual_amount: event.target.value })} className="mt-1 block w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white" />
                </label>
                <label className="text-xs text-white/60">
                  Data apariției
                  <input
                    required
                    type="date"
                    min={FINANCE_START}
                    max={FINANCE_END}
                    value={overrideDraft.moved_to_date}
                    onChange={(event) => setOverrideDraft({ ...overrideDraft, moved_to_date: event.target.value })}
                    className="mt-1 block w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="text-xs text-white/60 sm:col-span-2">
                  Card
                  <select value={overrideDraft.account_code} onChange={(event) => setOverrideDraft({ ...overrideDraft, account_code: event.target.value as FinanceAccountCode })} className="mt-1 block w-full rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white">
                    {FINANCE_ACCOUNTS.map((account) => (
                      <option key={account.code} value={account.code}>{account.label}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
                <button type="button" onClick={() => setOverrideDraft(null)} className="rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/10">
                  Anulează
                </button>
                {(overrideDraft.actual_amount !== String(overrideDraft.base_amount) || overrideDraft.moved_to_date !== overrideDraft.occurrence_date || overrideDraft.account_code !== overrideDraft.base_account_code) && (
                  <button type="button" disabled={savingOverride} onClick={() => void resetOccurrenceOverride()} className="rounded-lg px-3 py-2 text-sm text-cyan-200 hover:bg-cyan-400/10 disabled:opacity-50">
                    Revino la estimare
                  </button>
                )}
                <button disabled={savingOverride} className="rounded-lg bg-amber-300 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">
                  {savingOverride ? "Se salvează..." : "Salvează"}
                </button>
              </div>
            </form>
          </div>
        )}

        <details className="group overflow-hidden rounded-2xl border border-white/10 bg-slate-950/65">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-white/[0.03]">
            <span>
              <span className="block font-semibold">Setări carduri și solduri</span>
              <span className="mt-1 block text-xs text-white/45">Adaugă sau editează cardurile și soldurile inițiale.</span>
            </span>
            <span className="text-xs text-cyan-200 group-open:rotate-90">›</span>
          </summary>
          <section className="border-t border-white/[0.07] p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Conturi și solduri de pornire</h2>
              <p className="mt-1 text-xs text-white/50">Soldurile sunt private contului tău. Soldul inițial este la 1 decembrie 2026; proiecția ajunge la 31 decembrie 2027.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setAccountDraft({ label: "", is_active: true })} className="rounded-lg border border-cyan-300/30 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/10">
                + Card
              </button>
              <button type="button" disabled={savingBalances || loading} onClick={saveOpeningBalances} className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/15 disabled:opacity-50">
                {savingBalances ? "Se salvează..." : "Salvează solduri"}
              </button>
            </div>
          </div>
          {accountDraft && (
            <div className="mb-3 flex flex-wrap items-end gap-3 rounded-xl border border-cyan-300/20 bg-cyan-400/[0.04] p-4">
              <label className="text-xs text-white/55">
                Nume card
                <input
                  autoFocus
                  value={accountDraft.label}
                  onChange={(event) => setAccountDraft({ ...accountDraft, label: event.target.value })}
                  className="mt-1 block w-56 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
                  placeholder="Ex. Revolut Junior"
                />
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-white/70">
                <input
                  type="checkbox"
                  checked={accountDraft.is_active}
                  onChange={(event) => setAccountDraft({ ...accountDraft, is_active: event.target.checked })}
                  className="accent-cyan-400"
                />
                Activ
              </label>
              <button type="button" disabled={savingBalances} onClick={() => void saveAccount()} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">
                {savingBalances ? "Se salvează..." : "Salvează cardul"}
              </button>
              <button type="button" onClick={() => setAccountDraft(null)} className="rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/10">
                Anulează
              </button>
            </div>
          )}
          {financeAccounts.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {financeAccounts.map((account) => (
                <button
                  key={account.code}
                  type="button"
                  onClick={() => setAccountDraft({ code: account.code, label: account.label, is_active: account.is_active })}
                  className={`rounded-lg border px-3 py-1.5 text-xs ${account.is_active ? "border-white/10 bg-white/[0.04] text-white/70" : "border-amber-300/15 bg-amber-300/[0.04] text-amber-200/70"}`}
                >
                  {account.label} · {account.is_active ? "Activ" : "Arhivat"}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {FINANCE_ACCOUNTS.map((account) => (
              <article key={account.code} className="group rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-slate-950/80 p-4 transition hover:-translate-y-0.5 hover:border-cyan-300/30">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300/70">Card</p>
                    <h3 className="mt-1 text-lg font-semibold">{account.label}</h3>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => setAccountDraft({ code: account.code, label: account.label, is_active: account.is_active })}
                      className="rounded-lg px-2 py-1.5 text-xs text-white/45 hover:bg-white/10 hover:text-white/80"
                    >
                      Editează
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRecurringDraft(null);
                        setOverrideDraft(null);
                        setEntryDraft({ ...newEntryDraft(), account_code: account.code });
                      }}
                      className="rounded-lg border border-cyan-300/25 bg-cyan-400/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20"
                    >
                      + Adaugă
                    </button>
                  </div>
                </div>
                <p className="mt-4 text-2xl font-bold">{formatMoney(projectedEndBalances?.[account.code] ?? (Number(accounts[account.code]) || 0))}</p>
                <p className="mt-1 text-xs text-white/40">sold estimat · 31 dec. 2027</p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-emerald-400/[0.07] px-2.5 py-2">
                    <span className="block text-[10px] text-emerald-200/60">Intrări în perioadă</span>
                    <span className="mt-1 block text-sm font-semibold text-emerald-300">{formatMoney(accountTotals[account.code].income)}</span>
                  </div>
                  <div className="rounded-lg bg-rose-400/[0.07] px-2.5 py-2">
                    <span className="block text-[10px] text-rose-200/60">Cheltuieli în perioadă</span>
                    <span className="mt-1 block text-sm font-semibold text-rose-300">{formatMoney(accountTotals[account.code].expense)}</span>
                  </div>
                </div>
                <label className="mt-3 block text-xs text-white/55">
                  Sold inițial la 1 dec. 2026 (RON)
                  <input type="number" step="0.01" value={accounts[account.code]} onChange={(event) => setAccounts({ ...accounts, [account.code]: event.target.value })} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white" />
                </label>
              </article>
            ))}
          </div>
          </section>
        </details>

        <details className="group overflow-hidden rounded-2xl border border-white/10 bg-slate-950/65">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-white/[0.03]">
            <span>
              <span className="block font-semibold">Statistici și comparații</span>
              <span className="mt-1 block text-xs text-white/45">
                Categorii și tendințe pentru {periodLabel}.
              </span>
            </span>
            <span className="text-xs text-cyan-200 group-open:rotate-90">›</span>
          </summary>
          <div className="space-y-6 border-t border-white/[0.07] p-4 sm:p-5">
        <section className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Cheltuieli pe categorii</h2>
              <p className="mt-1 text-xs text-white/50">Sumele planificate sunt separate de cele efective; media la mâncare se calculează pe zilele trecute din interval.</p>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-950/65 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">Categorii</h3>
                <p className="mt-1 text-xs text-white/45">Adaugă, redenumește sau șterge categorii nefolosite.</p>
              </div>
              {!categoryDraft && (
                <button
                  type="button"
                  onClick={() => { setError(null); setCategoryDraft({ label: "" }); }}
                  className="rounded-lg border border-cyan-300/25 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/10"
                >
                  + Categorie
                </button>
              )}
            </div>
            {categoryDraft && (
              <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-cyan-300/15 bg-cyan-400/[0.035] p-3">
                <label className="text-xs text-white/55">
                  Nume categorie
                  <input
                    autoFocus
                    value={categoryDraft.label}
                    onChange={(event) => setCategoryDraft({ ...categoryDraft, label: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void saveCategory();
                      }
                    }}
                    className="mt-1 block w-56 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
                    placeholder="Ex. Animale"
                  />
                </label>
                <button
                  type="button"
                  disabled={savingCategory}
                  onClick={() => void saveCategory()}
                  className="rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
                >
                  {savingCategory ? "Se salvează..." : categoryDraft.code ? "Salvează" : "Adaugă"}
                </button>
                <button
                  type="button"
                  onClick={() => setCategoryDraft(null)}
                  className="rounded-lg px-3 py-2 text-xs text-white/55 hover:bg-white/10"
                >
                  Anulează
                </button>
              </div>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {financeCategories.map((category) => (
                <div key={category.code} className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.025] pl-3 pr-1.5 py-1.5">
                  <span className="text-xs text-white/75">{category.label}</span>
                  <button
                    type="button"
                    aria-label={`Editează categoria ${category.label}`}
                    onClick={() => { setError(null); setCategoryDraft({ code: category.code, label: category.label }); }}
                    className="rounded px-1.5 py-1 text-[10px] text-cyan-200 hover:bg-cyan-400/10"
                  >
                    Editează
                  </button>
                  {!["food", "fuel", "other"].includes(category.code) && (
                    <button
                      type="button"
                      disabled={savingCategory}
                      aria-label={`Șterge categoria ${category.label}`}
                      onClick={() => void deleteCategory(category)}
                      className="rounded px-1.5 py-1 text-[10px] text-rose-300/75 hover:bg-rose-400/10 hover:text-rose-200 disabled:opacity-50"
                    >
                      Șterge
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <article className="rounded-2xl border border-white/10 bg-slate-950/65 p-4">
              <h3 className="font-semibold">{getCategoryLabel("food", financeCategories)}</h3>
              <p className="mt-2 text-xl font-bold">{formatMoney(foodTotals.actual)}</p>
              <p className="mt-1 text-xs text-white/50">efectiv · {formatMoney(foodTotals.planned)} planificat</p>
              <p className="mt-3 text-sm text-cyan-200">
                Medie efectivă: {elapsedDays ? formatMoney(foodTotals.actual / elapsedDays) : "—"} / zi
              </p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-slate-950/65 p-4">
              <h3 className="font-semibold">{getCategoryLabel("fuel", financeCategories)}</h3>
              <p className="mt-2 text-xl font-bold">{formatMoney(fuelTotals.actual)}</p>
              <p className="mt-1 text-xs text-white/50">efectiv · {formatMoney(fuelTotals.planned)} planificat</p>
            </article>
            <article className="rounded-2xl border border-white/10 bg-slate-950/65 p-4 sm:col-span-2 xl:col-span-1">
              <h3 className="mb-2 font-semibold">Alte categorii · efectiv</h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                {financeCategories.filter((category) => category.code !== "food" && category.code !== "fuel")
                  .map((category) => (
                    <div key={category.code} className="flex justify-between gap-2 text-white/60">
                      <span>{category.label}</span>
                      <span className="whitespace-nowrap">{formatMoney(categoryTotals.get(category.code)?.actual ?? 0)}</span>
                    </div>
                  ))}
              </div>
            </article>
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/65 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Tendințe lunare comparative</h2>
              <p className="mt-1 text-xs text-white/50">Comparație pentru {trendMonthLabel} cu luna precedentă, pe baza tranzacțiilor efective.</p>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            {([
              { key: "income" as const, label: "Intrări", color: "bg-emerald-400", text: "text-emerald-300" },
              { key: "expense" as const, label: "Ieșiri", color: "bg-rose-400", text: "text-rose-300" },
            ]).map((metric) => {
              const current = monthlyTrend.current[metric.key];
              const previous = monthlyTrend.previous[metric.key];
              const max = Math.max(current, previous, 1);
              const change = formatPercentChange(current, previous);
              return (
                <article key={metric.key} className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{metric.label}</h3>
                      <p className="mt-1 text-xs text-white/40">
                        {CALENDAR_MONTHS.find((month) => month.value === monthlyTrend.previousMonth)?.label ?? monthlyTrend.previousMonth}
                        {" → "}
                        {trendMonthLabel}
                      </p>
                    </div>
                    <span className={`rounded-lg px-2 py-1 text-xs font-bold ${change.startsWith("+") ? "bg-emerald-400/10 text-emerald-300" : change.startsWith("-") ? "bg-rose-400/10 text-rose-300" : "bg-white/[0.06] text-white/60"}`}>
                      {change}
                    </span>
                  </div>
                  <div className="mt-4 space-y-3">
                    <div>
                      <div className="mb-1 flex justify-between text-xs text-white/50">
                        <span>{trendMonthLabel}</span>
                        <span className={metric.text}>{formatMoney(current)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className={`h-full rounded-full ${metric.color}`} style={{ width: `${Math.max((current / max) * 100, current > 0 ? 3 : 0)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs text-white/50">
                        <span>{CALENDAR_MONTHS.find((month) => month.value === monthlyTrend.previousMonth)?.label ?? monthlyTrend.previousMonth}</span>
                        <span>{formatMoney(previous)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-white/30" style={{ width: `${Math.max((previous / max) * 100, previous > 0 ? 3 : 0)}%` }} />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {financeCategories.map((category) => {
              const current = monthlyTrend.current.categories[category.code] ?? 0;
              const previous = monthlyTrend.previous.categories[category.code] ?? 0;
              if (current === 0 && previous === 0) return null;
              const max = Math.max(current, previous, 1);
              const change = formatPercentChange(current, previous);
              return (
                <article key={category.code} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">{category.label}</span>
                    <span className={`text-xs font-bold ${change.startsWith("+") ? "text-rose-300" : change.startsWith("-") ? "text-emerald-300" : "text-white/50"}`}>
                      {change}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-white/45">
                        <span>Curent</span>
                        <span className="font-semibold text-white/75">{formatMoney(current)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-cyan-400" style={{ width: `${Math.max((current / max) * 100, current > 0 ? 3 : 0)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-[11px] text-white/35">
                        <span>Luna precedentă</span>
                        <span>{formatMoney(previous)}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <div className="h-full rounded-full bg-white/25" style={{ width: `${Math.max((previous / max) * 100, previous > 0 ? 3 : 0)}%` }} />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
          </div>
        </details>

        <details className="group overflow-hidden rounded-2xl border border-white/10 bg-slate-950/65">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-white/[0.03]">
            <span>
              <span className="block font-semibold">Plăți recurente și estimări</span>
              <span className="mt-1 block text-xs text-white/45">{recurringPayments.length} configurate · ajustări pe zile individuale.</span>
            </span>
            <span className="text-xs text-cyan-200 group-open:rotate-90">›</span>
          </summary>
          <section className="border-t border-white/[0.07] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">Plăți recurente și estimări</h2>
              <p className="mt-1 text-xs text-white/50">Zilnic sau lunar, cu posibilitatea de a ajusta suma pentru o anumită zi fără să schimbi recurența de bază.</p>
            </div>
            <button type="button" onClick={() => { setError(null); setRecurringDraft(newRecurringDraft()); setEntryDraft(null); setOverrideDraft(null); }} className="rounded-lg border border-cyan-300/30 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/10">
              + Adaugă recurență
            </button>
          </div>
          {recurringPayments.length === 0 ? (
            <p className="rounded-lg bg-white/[0.03] px-4 py-5 text-sm text-white/55">Nu ai plăți recurente configurate.</p>
          ) : (
            <div className="grid gap-2 lg:grid-cols-2">
              {recurringPayments.map((payment) => (
                <article key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{payment.title}</p>
                    <p className="mt-1 text-xs text-white/50">
                      {payment.frequency === "daily" ? "În fiecare zi" : `Zilele ${payment.payment_days.join(", ")}`} · {getCategoryLabel(payment.category, financeCategories)} · {FINANCE_ACCOUNTS.find((account) => account.code === payment.account_code)?.label} · {payment.entry_type === "expense" ? "Cheltuială" : "Venit"} · {formatMoney(payment.amount)}
                      {!payment.is_active && <span className="ml-2 text-amber-300">Oprită</span>}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setRecurringDraft({
                      id: payment.id,
                      title: payment.title,
                      account_code: payment.account_code,
                      entry_type: payment.entry_type,
                      amount: String(payment.amount),
                      category: payment.category,
                      frequency: payment.frequency,
                      payment_days: payment.payment_days.join(", "),
                      start_date: payment.start_date,
                      end_date: payment.end_date ?? "",
                      is_active: payment.is_active,
                    })} className="rounded-lg px-3 py-1.5 text-xs text-cyan-200 hover:bg-cyan-400/10">Editează</button>
                    <button type="button" onClick={() => requestConfirm("Ștergi această plată recurentă? Va fi eliminată din calendar pe tot parcursul.", () => void deleteRecurringPayment(payment.id))} className="rounded-lg px-3 py-1.5 text-xs text-red-300 hover:bg-red-400/10">Șterge</button>
                  </div>
                </article>
              ))}
            </div>
          )}
          </section>
        </details>

        <section className="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/65">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 p-5">
            <div>
              <h2 className="text-lg font-semibold">Calendar financiar · dec. 2026 – dec. 2027</h2>
              <p className="mt-1 text-xs text-white/50">Alege o zi pentru a vedea tranzacțiile și soldurile pe fiecare card, într-un panel adaptat la ecran.</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={expandVisibleMonths} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white/70 hover:bg-white/10">
                Extinde lunile
              </button>
              <button type="button" onClick={collapseVisibleMonths} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-white/70 hover:bg-white/10">
                Restrânge lunile
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3 border-b border-white/[0.07] bg-white/[0.015] px-4 py-3 sm:px-5">
            <label className="text-xs text-white/55">
              Card
              <select
                value={accountFilter}
                onChange={(event) => setAccountFilter(event.target.value)}
                className="mt-1 block min-w-36 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="all">Toate cardurile</option>
                {FINANCE_ACCOUNTS.map((account) => <option key={account.code} value={account.code}>{account.label}</option>)}
              </select>
            </label>
            <label className="text-xs text-white/55">
              Categorie
              <select
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="mt-1 block min-w-40 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="all">Toate categoriile</option>
                {financeCategories.map((category) => <option key={category.code} value={category.code}>{category.label}</option>)}
              </select>
            </label>
            <label className="text-xs text-white/55">
              Tip
              <select
                value={entryTypeFilter}
                onChange={(event) => setEntryTypeFilter(event.target.value as FinanceEntryType | "all")}
                className="mt-1 block min-w-36 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-sm text-white"
              >
                <option value="all">Toate mișcările</option>
                <option value="income">Doar intrări</option>
                <option value="expense">Doar cheltuieli</option>
                <option value="transfer">Doar transferuri</option>
              </select>
            </label>
            {activeTransactionFilters && (
              <button
                type="button"
                onClick={() => {
                  setAccountFilter("all");
                  setCategoryFilter("all");
                  setEntryTypeFilter("all");
                }}
                className="rounded-lg px-3 py-2 text-xs text-cyan-200 hover:bg-cyan-400/10"
              >
                Resetează filtrele
              </button>
            )}
          </div>

          {loading ? (
            <p className="p-8 text-center text-sm text-white/55">Se încarcă planificarea...</p>
          ) : (
            <>
            <div className="max-h-[70vh] space-y-3 overflow-y-auto p-3 sm:p-5">
              {activeTransactionFilters && !visibleDays.some((day) => getFilteredActivities(day).length > 0) && (
                <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-white/45">
                  Nicio tranzacție nu corespunde filtrelor. Încearcă alte criterii sau resetează filtrele.
                </p>
              )}
              {visibleMonthGroups.map(({ month, days }) => {
                const matchingDays = days
                  .map((day) => ({ day, activities: getFilteredActivities(day) }))
                  .filter(({ activities: dayActivities }) => !activeTransactionFilters || dayActivities.length > 0);
                const monthActivities = matchingDays.flatMap(({ activities: dayActivities }) => dayActivities);
                // Index by date so a day can be compared with the previous day's ending balance per card.
                const dayIndex = new Map(dailyProjections.map((projection) => [projection.date, projection]));
                if (activeTransactionFilters && monthActivities.length === 0) return null;
                return (
                <section key={month} className="overflow-hidden rounded-xl border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => toggleMonth(month)}
                    className="flex w-full flex-wrap items-center justify-between gap-3 bg-white/[0.035] px-4 py-3 text-left hover:bg-white/[0.06]"
                    aria-expanded={expandedMonths.has(month)}
                  >
                    <span className="font-semibold text-cyan-100">
                      <span className="mr-2 text-xs text-cyan-300">{expandedMonths.has(month) ? "▾" : "▸"}</span>
                      {CALENDAR_MONTHS.find((item) => item.value === month)?.label ?? month}
                      <span className="ml-2 text-xs font-normal text-white/40">
                        {matchingDays.length} zile · {monthActivities.length} tranzacții
                      </span>
                    </span>
                    <span className="flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-emerald-300">
                        Intrări +{formatMoney(monthActivities.filter((activity) => activity.entry_type === "income").reduce((total, activity) => total + activity.amount, 0))}
                      </span>
                      <span className="rounded-full bg-rose-400/10 px-2.5 py-1 text-rose-300">
                        Ieșiri -{formatMoney(monthActivities.filter((activity) => activity.entry_type === "expense").reduce((total, activity) => total + activity.amount, 0))}
                      </span>
                    </span>
                  </button>
                  {expandedMonths.has(month) && (
                    <div className="divide-y divide-white/[0.06]">
                      {matchingDays.map(({ day, activities: dayActivities }) => {
                        const income = dayActivities.filter((activity) => activity.entry_type === "income").reduce((total, activity) => total + activity.amount, 0);
                        const expense = dayActivities.filter((activity) => activity.entry_type === "expense").reduce((total, activity) => total + activity.amount, 0);
                        const net = dayActivities.reduce((total, activity) => total + signedAmount(activity), 0);
                        const isToday = day.date === getLocalDate();
                        return (
                          <div
                            key={day.date}
                            className={`px-4 py-2 transition ${isToday ? "border-l-2 border-cyan-300/70 bg-cyan-400/[0.08]" : "border-l-2 border-l-transparent"}`}
                          >
                            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                              <button
                                type="button"
                                onClick={() => toggleDay(day.date)}
                                className="flex min-w-36 flex-col gap-0.5 text-left"
                                aria-expanded={expandedDays.has(day.date)}
                              >
                                <span className={`font-medium ${isToday ? "text-cyan-100" : "text-white/90"}`}>
                                  <span className="mr-1 text-xs text-cyan-300">{expandedDays.has(day.date) ? "▾" : "▸"}</span>
                                  {formatDate(day.date)}
                                  {isToday && <span className="ml-2 rounded-full bg-cyan-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">Azi</span>}
                                </span>
                                <span className="text-[11px] text-white/40">{dayActivities.length} tranzacții</span>
                              </button>
                              <span className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-[repeat(4,minmax(0,1fr))]">
                                {FINANCE_ACCOUNTS.map((account) => {
                                  const prevDate = new Date(Date.parse(day.date + "T00:00:00Z"));
                                  prevDate.setUTCDate(prevDate.getUTCDate() - 1);
                                  const prevDay = dayIndex.get(prevDate.toISOString().slice(0, 10));
                                  const delta = prevDay ? day.balance[account.code] - prevDay.balance[account.code] : 0;
                                  return (
                                  <span key={account.code} className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border-l-2 px-2 py-1.5 text-[11px] ${accountBalanceClass(account.code)}`}>
                                    <span className="text-white/50">{account.label}</span>
                                    <span className="flex items-center justify-end gap-1">
                                      <span className="font-semibold text-white/85">{formatMoney(day.balance[account.code])}</span>
                                      {delta < 0 && <span className="text-[10px] text-rose-400">▼</span>}
                                      {delta > 0 && <span className="text-[10px] text-emerald-400">▲</span>}
                                    </span>
                                  </span>
                                  );
                                })}
                              </span>
                              <span className="ml-auto flex shrink-0 items-center gap-3">
                                <span className="text-[11px] font-semibold text-emerald-300" title="Intrări">+{formatMoney(income)}</span>
                                <span className="text-[11px] font-semibold text-rose-300" title="Ieșiri">−{formatMoney(expense)}</span>
                                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${net >= 0 ? "bg-emerald-400/10 text-emerald-300" : "bg-rose-400/10 text-rose-300"}`}>
                                  Net {net >= 0 ? "+" : ""}{formatMoney(net)}
                                </span>
                                <span
                                  title="Soldul actual total (ultimul snapshot cunoscut)"
                                  className="rounded-full border border-cyan-300/20 bg-cyan-400/5 px-2.5 py-1 text-[11px] font-semibold text-cyan-100"
                                >
                                  Sold actual {formatMoney(FINANCE_ACCOUNTS.reduce((total, account) => total + day.actualBalance[account.code], 0))}
                                </span>
                              </span>
                            </div>
                            {expandedDays.has(day.date) && (
                              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-white/[0.06] pt-2 sm:grid-cols-[repeat(4,minmax(0,1fr))]">
                                {FINANCE_ACCOUNTS.map((account) => {
                                  const accountActivities = getAccountActivities(dayActivities, account.code);
                                  return (
                                  <span key={account.code} className="flex flex-col gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setError(null);
                                        setRecurringDraft(null);
                                        setOverrideDraft(null);
                                        setEntryDraft({ ...newEntryDraft(), account_code: account.code, entry_date: day.date });
                                      }}
                                      className="rounded-lg border border-dashed border-white/[0.1] px-2 py-1.5 text-left text-[11px] text-white/35 transition hover:border-cyan-300/30 hover:text-cyan-200"
                                    >
                                      + Adaugă pe {account.label}
                                    </button>
                                    {accountActivities.map((activity) => (
                                      <span key={activity.id} className="group flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-2 py-1 text-[11px]">
                                        <span className="flex min-w-0 items-center gap-1.5">
                                          <span className="truncate text-white/70">{activity.title}</span>
                                          {activity.planned && <span title="Tranzacție recurentă" className="shrink-0 text-[9px] font-semibold text-cyan-300">(R)</span>}
                                        </span>
                                        <span className="flex shrink-0 items-center gap-1.5">
                                          <span className={`font-semibold ${activity.entry_type === "income" ? "text-emerald-300" : activity.entry_type === "transfer" ? "text-cyan-300" : "text-rose-300"}`}>
                                            {activity.entry_type === "income" ? "+" : activity.entry_type === "transfer" ? "" : "-"}{formatMoney(activity.amount)}
                                          </span>
                                          {activity.planned && activity.recurring_payment_id ? (
                                            <>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEntryDraft(null);
                                                setRecurringDraft(null);
                                                setOverrideDraft({
                                                  recurring_payment_id: activity.recurring_payment_id!,
                                                  occurrence_date: activity.moved_from_date ?? activity.date,
                                                  title: activity.title,
                                                  base_amount: activity.base_amount ?? activity.amount,
                                                  actual_amount: String(activity.amount),
                                                  moved_to_date: activity.date,
                                                  account_code: activity.account_code,
                                                  base_account_code: activity.recurring_payment_id
                                                    ? recurringPayments.find((payment) => payment.id === activity.recurring_payment_id)?.account_code ?? activity.account_code
                                                    : activity.account_code,
                                                });
                                              }}
                                              aria-label="Editează apariția"
                                              title="Editează"
                                              className="hidden text-cyan-200/60 transition hover:text-cyan-100 group-hover:inline"
                                            >
                                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true">
                                                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                                              </svg>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => requestConfirm("Anulezi această apariție? Tranzacția dispare din calendar, dar recurența de bază rămâne.", () => void deleteOccurrenceOverride(activity))}
                                              aria-label="Anulează apariția"
                                              title="Anulează apariția"
                                              className="hidden text-white/25 transition hover:text-red-300 group-hover:inline"
                                            >
                                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true">
                                                <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
                                              </svg>
                                            </button>
                                            </>
                                          ) : !activity.recurring_payment_id ? (
                                            <>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setRecurringDraft(null);
                                                  setOverrideDraft(null);
                                                  setEntryDraft({
                                                    id: activity.id,
                                                    title: activity.title,
                                                    account_code: activity.account_code,
                                                    destination_account_code: activity.destination_account_code ?? "",
                                                    entry_type: activity.entry_type,
                                                    amount: String(activity.amount),
                                                    category: activity.category,
                                                    entry_date: activity.date,
                                                    is_planned: activity.planned,
                                                  });
                                                }}
                                                aria-label="Editează tranzacția"
                                                title="Editează"
                                                className="hidden text-cyan-200/60 transition hover:text-cyan-100 group-hover:inline"
                                              >
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true">
                                                  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                                                </svg>
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => requestConfirm("Ștergi această tranzacție?", () => void deleteEntry(activity.id))}
                                                aria-label="Șterge tranzacția"
                                                title="Șterge"
                                                className="hidden text-white/25 transition hover:text-red-300 group-hover:inline"
                                              >
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3" aria-hidden="true">
                                                  <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
                                                </svg>
                                              </button>
                                            </>
                                          ) : null}
                                        </span>
                                      </span>
                                    ))}
                                  </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
                );
              })}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] table-fixed border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-900 text-xs uppercase tracking-wide text-white/55">
                  <tr>
                    <th className="w-32 px-4 py-3">Ziua</th>
                    {FINANCE_ACCOUNTS.map((account) => (
                      <th key={account.code} className="px-3 py-3 align-bottom">
                        <div className="flex items-center justify-between gap-2">
                          <span>{account.label}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setError(null);
                              setRecurringDraft(null);
                              setOverrideDraft(null);
                              setEntryDraft({ ...newEntryDraft(), account_code: account.code, entry_date: getLocalDate() });
                            }}
                            className="rounded-md border border-cyan-300/20 px-2 py-1 text-[10px] font-semibold normal-case text-cyan-200 hover:bg-cyan-400/10"
                          >
                            + Adaugă
                          </button>
                        </div>
                        <div className="mt-1 flex gap-3 text-[10px] font-normal normal-case text-white/35">
                          <span>Început</span>
                          <span>Sold final</span>
                          <span>Net</span>
                        </div>
                      </th>
                    ))}
                    <th className="w-44 px-4 py-3 text-right">Sumar</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleMonthGroups.map(({ month, days }) => (
                    <Fragment key={month}>
                      <tr className="border-t border-cyan-300/15 bg-cyan-400/[0.055]">
                        <td colSpan={6} className="px-4 py-2">
                          <button
                            type="button"
                            onClick={() => toggleMonth(month)}
                            className="flex w-full items-center justify-between gap-3 text-left"
                            aria-expanded={expandedMonths.has(month)}
                          >
                            <span className="font-semibold text-cyan-100">
                              <span className="mr-2 text-xs text-cyan-300">{expandedMonths.has(month) ? "▾" : "▸"}</span>
                              {CALENDAR_MONTHS.find((item) => item.value === month)?.label ?? month}
                            </span>
                            <span className="flex items-center gap-4 text-right">
                              <span className="text-xs text-white/45">
                                {days.length} zile · {days.reduce((total, day) => total + day.activities.length, 0)} tranzacții
                              </span>
                              <span className="grid grid-cols-3 gap-3 text-xs">
                                <span>
                                  <span className="block text-[10px] text-amber-200/60">{getCategoryLabel("food", financeCategories)}</span>
                                  <span className="font-semibold text-amber-200">
                                    {formatMoney(visibleMonthCategoryTotals.get(month)?.food ?? 0)}
                                  </span>
                                </span>
                                <span>
                                  <span className="block text-[10px] text-white/40">Medie / zi</span>
                                  <span className="font-semibold text-amber-100">
                                    {formatMoney(visibleMonthCategoryTotals.get(month)?.elapsedFoodAverage ?? 0)}
                                  </span>
                                </span>
                                <span>
                                  <span className="block text-[10px] text-orange-200/60">{getCategoryLabel("fuel", financeCategories)}</span>
                                  <span className="font-semibold text-orange-200">
                                    {formatMoney(visibleMonthCategoryTotals.get(month)?.fuel ?? 0)}
                                  </span>
                                </span>
                              </span>
                              <span className="grid grid-cols-3 gap-3 text-xs">
                                <span>
                                  <span className="block text-[10px] text-emerald-300/60">Intrări</span>
                                  <span className="font-semibold text-emerald-300">
                                    +{formatMoney(days.reduce((total, day) => total + day.activities.filter((activity) => activity.entry_type === "income").reduce((sum, activity) => sum + activity.amount, 0), 0))}
                                  </span>
                                </span>
                                <span>
                                  <span className="block text-[10px] text-rose-300/60">Ieșiri</span>
                                  <span className="font-semibold text-rose-300">
                                    -{formatMoney(days.reduce((total, day) => total + day.activities.filter((activity) => activity.entry_type === "expense").reduce((sum, activity) => sum + activity.amount, 0), 0))}
                                  </span>
                                </span>
                                <span>
                                  <span className="block text-[10px] text-white/40">Net</span>
                                  <span className={`font-semibold ${days.reduce((total, day) => total + FINANCE_ACCOUNTS.reduce((sum, account) => sum + day.flow[account.code], 0), 0) >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                                    {formatMoney(days.reduce((total, day) => total + FINANCE_ACCOUNTS.reduce((sum, account) => sum + day.flow[account.code], 0), 0))}
                                  </span>
                                </span>
                              </span>
                            </span>
                          </button>
                        </td>
                      </tr>
                      {expandedMonths.has(month) && days.map((day) => (
                    <Fragment key={day.date}>
                    <tr className="border-t border-white/[0.07] align-top hover:bg-white/[0.025]">
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        <button
                          type="button"
                          onClick={() => toggleDay(day.date)}
                          className="flex w-full items-center gap-2 text-left"
                          aria-expanded={expandedDays.has(day.date)}
                        >
                          <span className="text-xs text-cyan-300">{expandedDays.has(day.date) ? "▾" : "▸"}</span>
                          <span>
                            {formatDate(day.date)}
                            <span className="mt-1 block text-[11px] font-normal text-white/35">
                              {day.activities.length} tranzacții
                            </span>
                          </span>
                        </button>
                      </td>
                      {FINANCE_ACCOUNTS.map((account) => {
                        const accountActivities = getAccountActivities(day.activities, account.code);
                        return (
                        <td key={account.code} className="px-3 py-3 align-top">
                          {expandedDays.has(day.date) ? (
                            accountActivities.length === 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setError(null);
                                  setRecurringDraft(null);
                                  setOverrideDraft(null);
                                  setEntryDraft({ ...newEntryDraft(), account_code: account.code, entry_date: day.date });
                                }}
                                className="w-full rounded-lg border border-dashed border-white/[0.08] px-2 py-3 text-center text-[11px] text-white/25 hover:border-cyan-300/20 hover:text-cyan-200"
                              >
                                + tranzacție
                              </button>
                            ) : (
                              <ul className="space-y-2">
                                {getAccountActivities(day.activities, account.code).map((activity) => (
                                  <li key={activity.id} className={`rounded-lg border px-2.5 py-2 ${activity.entry_type === "income" ? "border-emerald-300/15 bg-emerald-400/[0.05]" : activity.entry_type === "transfer" ? "border-cyan-300/15 bg-cyan-400/[0.05]" : "border-rose-300/15 bg-rose-400/[0.04]"}`}>
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="min-w-0">
                                        <span className="block truncate text-xs font-medium">{activity.title}</span>
                                        <span className={`mt-1 block text-[10px] ${activity.entry_type === "income" ? "text-emerald-300" : activity.entry_type === "transfer" ? "text-cyan-300" : "text-rose-300"}`}>
                                          {activity.entry_type === "income"
                                            ? `Intrare · ${getCategoryLabel(activity.category, financeCategories)}`
                                            : activity.entry_type === "transfer"
                                              ? transferLabel(activity)
                                              : `Cheltuială · ${getCategoryLabel(activity.category, financeCategories)}`}
                                        </span>
                                      </span>
                                      <span className={`whitespace-nowrap text-xs font-bold ${activity.entry_type === "income" ? "text-emerald-300" : activity.entry_type === "transfer" ? "text-cyan-300" : "text-rose-300"}`}>
                                        {activity.entry_type === "income" ? "+" : activity.entry_type === "transfer" ? "" : "-"}{formatMoney(activity.amount)}
                                      </span>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between gap-2">
                                      <span className={activity.planned ? "text-[10px] text-cyan-300" : "text-[10px] text-white/40"}>
                                        {activity.planned
                                          ? activity.recurring_payment_id
                                            ? activity.moved_from_date
                                              ? `Mutată din ${formatDate(activity.moved_from_date)}`
                                              : activity.overridden ? "Sumă ajustată" : "Estimare recurentă"
                                            : "Planificat"
                                          : "Înregistrat"}
                                      </span>
                                      {activity.planned && activity.recurring_payment_id ? (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setError(null);
                                            setEntryDraft(null);
                                            setRecurringDraft(null);
                                            setOverrideDraft({
                                              recurring_payment_id: activity.recurring_payment_id!,
                                              occurrence_date: activity.moved_from_date ?? activity.date,
                                              title: activity.title,
                                              base_amount: activity.base_amount ?? activity.amount,
                                              actual_amount: String(activity.amount),
                                              moved_to_date: activity.date,
                                              account_code: activity.account_code,
                                              base_account_code: recurringPayments.find((payment) => payment.id === activity.recurring_payment_id)?.account_code ?? activity.account_code,
                                            });
                                          }}
                                          className="text-[10px] text-cyan-200 hover:text-cyan-100"
                                        >
                                          {activity.overridden ? "Modifică" : "Ajustează"}
                                        </button>
                                      ) : !activity.recurring_payment_id ? (
                                        <span className="flex gap-2">
                                          {activity.entry_type !== "transfer" && (
                                          <label className="flex items-center gap-1 text-[10px] text-white/45">
                                            Mută
                                            <select
                                              value={activity.account_code}
                                              disabled={movingEntryId === activity.id}
                                              onChange={(event) => void moveEntryToAccount(activity.id, event.target.value)}
                                              className="max-w-24 rounded border border-white/10 bg-slate-900 px-1.5 py-1 text-[10px] text-white"
                                              aria-label={`Mută ${activity.title} pe alt card`}
                                            >
                                              {FINANCE_ACCOUNTS.map((targetAccount) => (
                                                <option key={targetAccount.code} value={targetAccount.code}>
                                                  {targetAccount.label}
                                                </option>
                                              ))}
                                            </select>
                                          </label>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setError(null);
                                              setRecurringDraft(null);
                                              setOverrideDraft(null);
                                              setEntryDraft({
                                                id: activity.id,
                                                title: activity.title,
                                                account_code: activity.account_code,
                                                destination_account_code: activity.destination_account_code ?? "",
                                                entry_type: activity.entry_type,
                                                amount: String(activity.amount),
                                                category: activity.category,
                                                entry_date: activity.date,
                                                is_planned: activity.planned,
                                              });
                                            }}
                                            className="text-[10px] text-cyan-200 hover:text-cyan-100"
                                          >
                                            Editează
                                          </button>
                                          <button type="button" onClick={() => requestConfirm("Ștergi această tranzacție?", () => void deleteEntry(activity.id))} className="text-[10px] text-white/30 hover:text-red-300">Șterge</button>
                                        </span>
                                      ) : null}
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )
                          ) : (
                            accountActivities.length === 0 ? (
                              <span className="block text-[11px] text-white/25">—</span>
                            ) : (
                              <span className="block truncate text-[11px] text-white/35">
                                {accountActivities.length} {accountActivities.length === 1 ? "tranzacție" : "tranzacții"}
                              </span>
                            )
                          )}
                          {day.snapshots.filter((snapshot) => snapshot.account_code === account.code).map((snapshot) => (
                            <span key={snapshot.id} className="mt-1 block text-[10px] text-white/35">
                              Sold Excel {snapshot.snapshot_kind === "monthly" ? "la începutul lunii" : "la începutul zilei"}: {formatMoney(snapshot.balance)}
                            </span>
                          ))}
                        </td>
                        );
                      })}
                      <td className="px-4 py-3 text-right align-top">
                        <div className="space-y-1">
                          <div>
                            <span className="block text-[10px] text-emerald-300/60">Intrări</span>
                            <span className="text-xs font-semibold text-emerald-300">
                              +{formatMoney(day.activities.filter((activity) => activity.entry_type === "income").reduce((total, activity) => total + activity.amount, 0))}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-rose-300/60">Ieșiri</span>
                            <span className="text-xs font-semibold text-rose-300">
                              -{formatMoney(day.activities.filter((activity) => activity.entry_type === "expense").reduce((total, activity) => total + activity.amount, 0))}
                            </span>
                          </div>
                          <div className="border-t border-white/[0.07] pt-1">
                            <span className="block text-[10px] text-white/40">Net</span>
                            <span className={`text-xs font-bold ${FINANCE_ACCOUNTS.reduce((total, account) => total + day.flow[account.code], 0) >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                              {formatMoney(FINANCE_ACCOUNTS.reduce((total, account) => total + day.flow[account.code], 0))}
                            </span>
                          </div>
                          <div className="border-t border-white/[0.07] pt-1">
                            <span className="block text-[10px] text-cyan-200/60">Sold actual</span>
                            <span className="text-xs font-bold text-cyan-100">
                              {formatMoney(FINANCE_ACCOUNTS.reduce((total, account) => total + day.actualBalance[account.code], 0))}
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                    <tr className="border-t border-white/[0.04] bg-white/[0.015] text-[11px]">
                      <td className="px-4 py-1.5 text-[10px] uppercase tracking-wide text-white/30">Solduri</td>
                      {FINANCE_ACCOUNTS.map((account) => {
                        const dayNet = day.flow[account.code];
                        const dayNetClass = dayNet > 0 ? "text-emerald-300" : dayNet < 0 ? "text-rose-300" : "text-white/30";
                        return (
                        <td key={account.code} className="px-3 py-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-white/40">
                              {formatMoney(day.startBalance[account.code])}
                              <span className="text-white/25"> → </span>
                              <span className="font-semibold text-white/85">{formatMoney(day.balance[account.code])}</span>
                            </span>
                            <span className={`font-semibold ${dayNetClass}`}>
                              {dayNet >= 0 ? "+" : ""}{formatMoney(dayNet)}
                            </span>
                          </div>
                        </td>
                        );
                      })}
                      <td className="px-4 py-1.5 text-right text-white/40">
                        {(() => {
                          const totalStart = FINANCE_ACCOUNTS.reduce((sum, account) => sum + day.startBalance[account.code], 0);
                          const totalEnd = FINANCE_ACCOUNTS.reduce((sum, account) => sum + day.balance[account.code], 0);
                          return <>{formatMoney(totalStart)}<span className="text-white/25"> → </span><span className="font-semibold text-white/85">{formatMoney(totalEnd)}</span></>;
                        })()}
                      </td>
                    </tr>
                    </Fragment>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
          <div className="border-t border-white/10 px-5 py-3 text-xs text-white/40">
            Interval: 1 decembrie 2026 – 31 decembrie 2027. Soldurile sunt estimative și includ doar datele introduse aici.
          </div>
        </section>

        {selectedDay && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSelectedDayDate(null);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="finance-day-title"
              className="flex h-full w-full max-w-2xl flex-col border-l border-white/10 bg-slate-950 shadow-2xl"
            >
              <header className="border-b border-white/10 p-5 sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">Detalii pe zi</p>
                    <h2 id="finance-day-title" className="mt-1 text-2xl font-bold">{formatDate(selectedDay.date)}</h2>
                    <p className="mt-1 text-sm text-white/45">{selectedDay.date}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedDayDate(null)}
                    aria-label="Închide detaliile zilei"
                    className="rounded-lg border border-white/10 px-3 py-2 text-sm text-white/60 hover:bg-white/10 hover:text-white"
                  >
                    Închide
                  </button>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {[
                    {
                      label: "Intrări",
                      amount: selectedDayActivities.filter((activity) => activity.entry_type === "income").reduce((total, activity) => total + activity.amount, 0),
                      className: "text-emerald-300",
                    },
                    {
                      label: "Ieșiri",
                      amount: selectedDayActivities.filter((activity) => activity.entry_type === "expense").reduce((total, activity) => total + activity.amount, 0),
                      className: "text-rose-300",
                    },
                    {
                      label: "Net",
                      amount: selectedDayActivities.reduce((total, activity) => total + signedAmount(activity), 0),
                      className: selectedDayActivities.reduce((total, activity) => total + signedAmount(activity), 0) >= 0 ? "text-emerald-300" : "text-rose-300",
                    },
                  ].map((summary) => (
                    <div key={summary.label} className="rounded-xl border border-white/[0.08] bg-white/[0.035] p-3">
                      <span className="block text-xs text-white/40">{summary.label}</span>
                      <span className={`mt-1 block text-sm font-bold ${summary.className}`}>
                        {summary.label === "Intrări" ? "+" : summary.label === "Ieșiri" ? "-" : ""}
                        {formatMoney(summary.amount)}
                      </span>
                    </div>
                  ))}
                </div>
                {activeTransactionFilters && (
                  <p className="text-xs text-white/40">Totalurile din acest panel respectă filtrele. Soldurile cardurilor rămân soldurile complete ale zilei.</p>
                )}
              </header>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                {FINANCE_ACCOUNTS
                  .filter((account) => accountFilter === "all" || account.code === accountFilter)
                  .map((account) => {
                  const accountActivities = getAccountActivities(selectedDayActivities, account.code);
                  const filteredFlow = accountActivities.reduce((total, activity) => total + getAccountActivityFlow(activity, account.code), 0);
                  return (
                    <article key={account.code} className="overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.025]">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
                        <div>
                          <h3 className="font-semibold">{account.label}</h3>
                          <p className="mt-1 text-xs text-white/40">
                            Sold la finalul zilei {formatMoney(selectedDay.balance[account.code])}
                            <span className={`ml-2 ${filteredFlow >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                              ({activeTransactionFilters ? "filtrat " : ""}{filteredFlow >= 0 ? "+" : ""}{formatMoney(filteredFlow)})
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setRecurringDraft(null);
                            setOverrideDraft(null);
                            setSelectedDayDate(null);
                            setEntryDraft({ ...newEntryDraft(), account_code: account.code, entry_date: selectedDay.date });
                          }}
                          className="rounded-lg border border-cyan-300/25 bg-cyan-400/[0.08] px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/15"
                        >
                          + Tranzacție
                        </button>
                      </div>

                      {accountActivities.length === 0 ? (
                        <p className="px-4 py-4 text-sm text-white/35">Nicio tranzacție pe acest card.</p>
                      ) : (
                        <ul className="divide-y divide-white/[0.06]">
                          {accountActivities.map((activity) => (
                            <li key={activity.id} className="px-4 py-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium">{activity.title}</p>
                                  <p className={`mt-1 text-xs ${activity.entry_type === "income" ? "text-emerald-300" : activity.entry_type === "transfer" ? "text-cyan-300" : "text-rose-300"}`}>
                                    {activity.entry_type === "income"
                                      ? `Intrare · ${getCategoryLabel(activity.category, financeCategories)}`
                                      : activity.entry_type === "transfer"
                                        ? transferLabel(activity)
                                        : `Cheltuială · ${getCategoryLabel(activity.category, financeCategories)}`}
                                  </p>
                                </div>
                                <p className={`whitespace-nowrap text-sm font-bold ${activity.entry_type === "income" ? "text-emerald-300" : activity.entry_type === "transfer" ? "text-cyan-300" : "text-rose-300"}`}>
                                  {activity.entry_type === "income" ? "+" : activity.entry_type === "transfer" ? "" : "-"}{formatMoney(activity.amount)}
                                </p>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                <span className={activity.planned ? "text-xs text-cyan-300" : "text-xs text-white/40"}>
                                  {activity.planned
                                    ? activity.recurring_payment_id
                                      ? activity.moved_from_date
                                        ? `Mutată din ${formatDate(activity.moved_from_date)}`
                                        : activity.overridden ? "Sumă ajustată" : "Estimare recurentă"
                                      : "Planificat"
                                    : "Înregistrat"}
                                </span>
                                {activity.planned && activity.recurring_payment_id ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEntryDraft(null);
                                      setRecurringDraft(null);
                                      setOverrideDraft({
                                        recurring_payment_id: activity.recurring_payment_id!,
                                        occurrence_date: activity.moved_from_date ?? activity.date,
                                        title: activity.title,
                                        base_amount: activity.base_amount ?? activity.amount,
                                        actual_amount: String(activity.amount),
                                        moved_to_date: activity.date,
                                        account_code: activity.account_code,
                                        base_account_code: recurringPayments.find((payment) => payment.id === activity.recurring_payment_id)?.account_code ?? activity.account_code,
                                      });
                                    }}
                                    className="text-xs text-cyan-200 hover:text-cyan-100"
                                  >
                                    {activity.overridden ? "Modifică suma" : "Ajustează suma"}
                                  </button>
                                ) : !activity.recurring_payment_id ? (
                                  <div className="flex flex-wrap items-center gap-3">
                                    {activity.entry_type !== "transfer" && (
                                    <label className="flex items-center gap-1.5 text-xs text-white/45">
                                      Mută pe
                                      <select
                                        value={activity.account_code}
                                        disabled={movingEntryId === activity.id}
                                        onChange={(event) => void moveEntryToAccount(activity.id, event.target.value)}
                                        className="max-w-32 rounded-md border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white"
                                        aria-label={`Mută ${activity.title} pe alt card`}
                                      >
                                        {FINANCE_ACCOUNTS.map((targetAccount) => (
                                          <option key={targetAccount.code} value={targetAccount.code}>{targetAccount.label}</option>
                                        ))}
                                      </select>
                                    </label>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setError(null);
                                        setRecurringDraft(null);
                                        setOverrideDraft(null);
                                        setSelectedDayDate(null);
                                        setEntryDraft({
                                          id: activity.id,
                                          title: activity.title,
                                          account_code: activity.account_code,
                                          destination_account_code: activity.destination_account_code ?? "",
                                          entry_type: activity.entry_type,
                                          amount: String(activity.amount),
                                          category: activity.category,
                                          entry_date: activity.date,
                                          is_planned: activity.planned,
                                        });
                                      }}
                                      className="text-xs text-cyan-200 hover:text-cyan-100"
                                    >
                                      Editează
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => requestConfirm("Ștergi această tranzacție?", () => void deleteEntry(activity.id))}
                                      className="text-xs text-white/35 hover:text-red-300"
                                    >
                                      Șterge
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                      {selectedDay.snapshots.filter((snapshot) => snapshot.account_code === account.code).map((snapshot) => (
                        <p key={snapshot.id} className="border-t border-white/[0.06] px-4 py-2 text-xs text-white/40">
                          Sold Excel {snapshot.snapshot_kind === "monthly" ? "la începutul lunii" : "la începutul zilei"}: {formatMoney(snapshot.balance)}
                        </p>
                      ))}
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>

      {confirmState && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmState(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="finance-confirm-title"
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-950 p-5 shadow-2xl"
          >
            <h2 id="finance-confirm-title" className="text-base font-bold text-white">Confirmare</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/60">{confirmState.message}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-white/70 transition hover:bg-white/5 hover:text-white"
              >
                Anulează
              </button>
              <button
                type="button"
                onClick={() => {
                  const action = confirmState.onConfirm;
                  setConfirmState(null);
                  action();
                }}
                className="rounded-lg bg-red-500/90 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-500"
              >
                Șterge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
