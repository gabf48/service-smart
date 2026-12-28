"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/app/context/useAuth";
import {
  FINANCE_CATEGORIES,
  type FinanceCategoryOption,
  type FinanceEntry,
  type FinanceOccurrenceOverride,
  type FinanceRecurringPayment,
  financeCategoryEmoji,
} from "../_types/personalFinance";
import { getDateRange, getFinanceActivities, signedAmount } from "../_utils/financeCalendar";
import { FinanceToast } from "./FinanceToast";

const FINANCE_START = "2026-12-01";
const FINANCE_END = "2027-12-31";

const MONTHS = [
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

const DAY_LABELS = ["d", "l", "ma", "mi", "j", "v", "s"];

function formatMoney(value: number) {
  return new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 0 }).format(value) + " RON";
}

function formatCompact(value: number) {
  return new Intl.NumberFormat("ro-RO", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function formatDayLabel(date: string) {
  const parsed = new Date(Date.parse(date + "T00:00:00Z"));
  const weekday = DAY_LABELS[parsed.getUTCDay()];
  return `${weekday}. ${String(parsed.getUTCDate()).padStart(2, "0")}`;
}

interface DayStat {
  date: string;
  income: number;
  expense: number;
}

interface MonthStat {
  month: string;
  days: DayStat[];
  totalIncome: number;
  totalExpense: number;
}

function cumulativeSeries(days: DayStat[]) {
  let runIncome = 0;
  let runExpense = 0;
  return days.map((day) => {
    runIncome += day.income;
    runExpense += day.expense;
    return { income: runIncome, expense: runExpense };
  });
}

function MonthTileGrid({ value, onChange, compact = false }: { value: string; onChange: (value: string) => void; compact?: boolean }) {
  const byYear = new Map<string, typeof MONTHS>();
  for (const month of MONTHS) {
    const year = month.value.slice(0, 4);
    const list = byYear.get(year) ?? [];
    list.push(month);
    byYear.set(year, list);
  }
  const todayMonth = new Date().toISOString().slice(0, 7);

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      {[...byYear.entries()].map(([year, months]) => (
        <div key={year} className="flex items-center gap-2 sm:gap-3">
          <span className={`shrink-0 font-semibold text-white/40 ${compact ? "w-9 text-[10px]" : "w-11 text-xs"}`}>{year}</span>
          <div className="grid flex-1 grid-cols-6 gap-1.5 sm:grid-cols-12">
            {months.map((month) => {
              const isSelected = month.value === value;
              return (
                <button
                  key={month.value}
                  type="button"
                  onClick={() => onChange(month.value)}
                  title={month.label}
                  aria-pressed={isSelected}
                  className={`relative rounded-lg border px-1 py-1.5 text-center font-semibold transition ${
                    isSelected
                      ? "border-cyan-300/60 bg-cyan-400/20 text-cyan-100"
                      : "border-white/10 bg-white/[0.03] text-white/50 hover:border-cyan-300/30 hover:text-cyan-200"
                  } ${compact ? "text-[10px]" : "text-[11px]"}`}
                >
                  {month.label.slice(0, 3)}
                  {month.value === todayMonth && !isSelected && (
                    <span className="absolute right-1 top-1 h-1 w-1 rounded-full bg-amber-300" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function MonthPickerButton({ value, onChange, ariaLabel }: { value: string; onChange: (value: string) => void; ariaLabel: string }) {
  const [open, setOpen] = useState(false);
  const label = MONTHS.find((month) => month.value === value)?.label ?? value;
  return (
    <span className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white/80 transition hover:border-cyan-300/30"
      >
        {label}
        <span className="text-[9px] text-white/40">▾</span>
      </button>
      {open && (
        <>
          <span className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <span className="absolute right-0 z-40 mt-2 block w-[calc(100vw-3rem)] max-w-sm rounded-xl border border-white/10 bg-slate-900 p-3 shadow-2xl">
            <MonthTileGrid
              compact
              value={value}
              onChange={(next) => {
                onChange(next);
                setOpen(false);
              }}
            />
          </span>
        </>
      )}
    </span>
  );
}

export function FinanceStats() {
  const { user } = useAuth();
  const userId = user?.id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entries, setEntries] = useState<FinanceEntry[]>([]);
  const [recurringPayments, setRecurringPayments] = useState<FinanceRecurringPayment[]>([]);
  const [overrides, setOverrides] = useState<FinanceOccurrenceOverride[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => new Date().toISOString().slice(0, 7) < "2026-12" ? "2026-12" : new Date().toISOString().slice(0, 7) > "2027-12" ? "2027-12" : new Date().toISOString().slice(0, 7));
  const [hoveredDay, setHoveredDay] = useState<DayStat | null>(null);
  const [cumulative, setCumulative] = useState(false);
  const [compareA, setCompareA] = useState("2026-12");
  const [compareB, setCompareB] = useState("2027-01");
  const [categories, setCategories] = useState<FinanceCategoryOption[]>(FINANCE_CATEGORIES);
  const [categoryType, setCategoryType] = useState<"income" | "expense">("expense");
  const [categoryMonths, setCategoryMonths] = useState<string[]>(() => {
    const month = new Date().toISOString().slice(0, 7);
    return [month < "2026-12" ? "2026-12" : month > "2027-12" ? "2027-12" : month];
  });

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    const [entryResult, recurringResult, overrideResult, categoryResult] = await Promise.all([
      supabase
        .from("personal_finance_entries")
        .select("id, entry_date, account_code, destination_account_code, entry_type, title, amount, category, is_planned")
        .eq("user_id", userId)
        .gte("entry_date", FINANCE_START)
        .lte("entry_date", FINANCE_END),
      supabase
        .from("personal_finance_recurring_payments")
        .select("id, account_code, entry_type, title, amount, category, frequency, payment_days, payment_day, start_date, end_date, is_active")
        .eq("user_id", userId),
      supabase
        .from("personal_finance_occurrence_overrides")
        .select("id, recurring_payment_id, occurrence_date, actual_amount, moved_to_date, account_code, deleted")
        .eq("user_id", userId),
      supabase
        .from("personal_finance_categories")
        .select("category_code, label, sort_order")
        .eq("user_id", userId)
        .order("sort_order"),
    ]);
    const queryError = entryResult.error || recurringResult.error || overrideResult.error || categoryResult.error;
    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }
    setEntries((entryResult.data ?? []) as FinanceEntry[]);
    setRecurringPayments((recurringResult.data ?? []) as FinanceRecurringPayment[]);
    setOverrides((overrideResult.data ?? []) as FinanceOccurrenceOverride[]);
    const loadedCategories = ((categoryResult.data ?? []) as Array<{ category_code: string; label: string; sort_order: number }>)
      .map((category) => ({ code: category.category_code, label: category.label, sort_order: category.sort_order }));
    setCategories(loadedCategories.length > 0 ? loadedCategories : FINANCE_CATEGORIES);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const monthStats = useMemo<MonthStat[]>(() => {
    const activities = getFinanceActivities(FINANCE_START, FINANCE_END, entries, recurringPayments, overrides);
    const byDate = new Map<string, DayStat>();
    for (const date of getDateRange(FINANCE_START, FINANCE_END)) {
      byDate.set(date, { date, income: 0, expense: 0 });
    }
    for (const activity of activities) {
      const day = byDate.get(activity.date);
      if (!day) continue;
      const signed = signedAmount(activity);
      if (activity.entry_type === "transfer") continue;
      if (signed >= 0) day.income += signed;
      else day.expense += -signed;
    }
    return MONTHS.map(({ value }) => {
      const days = [...byDate.values()].filter((day) => day.date.startsWith(value));
      return {
        month: value,
        days,
        totalIncome: days.reduce((total, day) => total + day.income, 0),
        totalExpense: days.reduce((total, day) => total + day.expense, 0),
      };
    });
  }, [entries, recurringPayments, overrides]);

  const categoryTotals = useMemo(() => {
    const activities = getFinanceActivities(FINANCE_START, FINANCE_END, entries, recurringPayments, overrides);
    const totals = new Map<string, number>();
    for (const activity of activities) {
      if (activity.entry_type !== categoryType) continue;
      if (!categoryMonths.some((month) => activity.date.startsWith(month))) continue;
      const signed = signedAmount(activity);
      totals.set(activity.category, (totals.get(activity.category) ?? 0) + Math.abs(signed));
    }
    return [...totals.entries()]
      .map(([category, total]) => ({ category, total }))
      .sort((first, second) => second.total - first.total);
  }, [entries, recurringPayments, overrides, categoryType, categoryMonths]);

  const categoryGrandTotal = categoryTotals.reduce((total, item) => total + item.total, 0);
  const categoryMax = Math.max(1, ...categoryTotals.map((item) => item.total));
  const categoryLabelMap = new Map([
    ...FINANCE_CATEGORIES.map((category) => [category.code, category.label] as const),
    ...categories.map((category) => [category.code, category.label] as const),
  ]);
  const categoryDisplayName = (code: string) => {
    const label = categoryLabelMap.get(code) ?? code.replace(/[-_]+/g, " ").replace(/^./, (char) => char.toUpperCase());
    return `${financeCategoryEmoji(code, label)} ${label}`;
  };

  const monthA = monthStats.find((stat) => stat.month === compareA) ?? null;
  const monthB = monthStats.find((stat) => stat.month === compareB) ?? null;
  const current = monthStats.find((stat) => stat.month === selectedMonth) ?? monthStats[0];
  const monthIndex = MONTHS.findIndex((month) => month.value === current?.month);

  // Chart scale: max daily flow across the selected month.
  const maxDaily = Math.max(1, ...current.days.map((day) => Math.max(day.income, day.expense)));
  const series = current.days.map((day, index) => {
    const cumIncome = current.days.slice(0, index + 1).reduce((total, item) => total + item.income, 0);
    const cumExpense = current.days.slice(0, index + 1).reduce((total, item) => total + item.expense, 0);
    return { ...day, cumIncome, cumExpense };
  });
  const maxValue = cumulative
    ? Math.max(1, ...series.map((item) => Math.max(item.cumIncome, item.cumExpense)))
    : maxDaily;
  const net = current ? current.totalIncome - current.totalExpense : 0;
  const busiestExpenseDay = current.days.reduce((best, day) => (day.expense > best.expense ? day : best), current.days[0]);
  const busiestIncomeDay = current.days.reduce((best, day) => (day.income > best.income ? day : best), current.days[0]);

  return (
    <div className="space-bg min-h-dvh text-white">
      <main className="mx-auto max-w-[1200px] space-y-6 px-4 py-8 sm:px-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">Statistici</p>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Intrări și ieșiri, zi cu zi</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/65">
              Diagrama zilnică pentru luna selectată: veniturile în verde, cheltuielile în roșu.
              Include și tranzacțiile planificate din recurențe.
            </p>
          </div>
          <Link
            href="/financiar"
            className="rounded-lg border border-cyan-300/30 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/10"
          >
            ← Înapoi la finanțe
          </Link>
        </header>

        {error && <FinanceToast kind="error" message={error} onDismiss={() => setError(null)} />}

        {/* Month navigation */}
        <div className="rounded-2xl border border-white/10 bg-slate-950/65 p-4">
          <MonthTileGrid value={current?.month ?? "2026-12"} onChange={setSelectedMonth} />
        </div>

        {loading ? (
          <p className="py-16 text-center text-white/50">Se încarcă statisticile...</p>
        ) : current && (
          <>
            {/* Month totals */}
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-300/20 bg-emerald-400/[0.06] p-5 text-center">
                <p className="text-xs text-emerald-200/60">Intrări în lună</p>
                <p className="mt-2 text-3xl font-bold text-emerald-300">{formatMoney(current.totalIncome)}</p>
              </div>
              <div className="rounded-2xl border border-rose-300/20 bg-rose-400/[0.06] p-5 text-center">
                <p className="text-xs text-rose-200/60">Ieșiri în lună</p>
                <p className="mt-2 text-3xl font-bold text-rose-300">{formatMoney(current.totalExpense)}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-center">
                <p className="text-xs text-white/50">Net în lună</p>
                <p className={`mt-2 text-3xl font-bold ${net >= 0 ? "text-emerald-300" : "text-rose-300"}`}>
                  {formatMoney(net)}
                </p>
              </div>
            </section>

            {/* Daily line chart */}
            <section className="rounded-2xl border border-white/10 bg-slate-950/65 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white/80">
                  {cumulative ? `Cumulativ în lună · ${MONTHS[monthIndex]?.label}` : `Pe zi · ${MONTHS[monthIndex]?.label}`}
                </h2>
                <div className="flex items-center gap-4 text-[11px] text-white/50">
                  <span className="flex items-center gap-1.5"><span className="h-[3px] w-4 rounded-full bg-emerald-400" /> Intrări</span>
                  <span className="flex items-center gap-1.5"><span className="h-[3px] w-4 rounded-full bg-rose-400" /> Ieșiri</span>
                  <button
                    type="button"
                    onClick={() => setCumulative((value) => !value)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${cumulative ? "border-cyan-300/40 bg-cyan-400/10 text-cyan-200" : "border-white/15 text-white/50 hover:bg-white/5"}`}
                    aria-pressed={cumulative}
                  >
                    Cumulativ
                  </button>
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                {/* Y-axis labels */}
                <div className="relative hidden w-14 shrink-0 text-right text-[9px] text-white/35 sm:block" aria-hidden="true">
                  {[0, 25, 50, 75, 100].map((percent) => (
                    <span key={percent} className="absolute right-0 -translate-y-1/2" style={{ top: `${percent}%` }}>
                      {formatCompact(Math.round(maxValue * (1 - percent / 100)))}
                    </span>
                  ))}
                </div>

                <div className="relative h-56 flex-1">
                  {/* Horizontal gridlines */}
                  {[0, 25, 50, 75, 100].map((percent) => (
                    <div
                      key={percent}
                      className="absolute left-0 right-0 border-t border-white/[0.05]"
                      style={{ top: `${percent}%` }}
                    />
                  ))}

                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 h-full w-full overflow-visible"
                    aria-hidden="true"
                  >
                    {/* Income area + line */}
                    <polygon
                      points={`${(0.5 / series.length) * 100},100 ${series.map((item, index) => `${((index + 0.5) / series.length) * 100},${100 - ((cumulative ? item.cumIncome : item.income) / maxValue) * 100}`).join(" ")} ${((series.length - 0.5) / series.length) * 100},100`}
                      fill="url(#income-fill)"
                    />
                    <polyline
                      points={series.map((item, index) => `${((index + 0.5) / series.length) * 100},${100 - ((cumulative ? item.cumIncome : item.income) / maxValue) * 100}`).join(" ")}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    {/* Expense area + line */}
                    <polygon
                      points={`${(0.5 / series.length) * 100},100 ${series.map((item, index) => `${((index + 0.5) / series.length) * 100},${100 - ((cumulative ? item.cumExpense : item.expense) / maxValue) * 100}`).join(" ")} ${((series.length - 0.5) / series.length) * 100},100`}
                      fill="url(#expense-fill)"
                    />
                    <polyline
                      points={series.map((item, index) => `${((index + 0.5) / series.length) * 100},${100 - ((cumulative ? item.cumExpense : item.expense) / maxValue) * 100}`).join(" ")}
                      fill="none"
                      stroke="#fb7185"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    <defs>
                      <linearGradient id="income-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#34d399" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="expense-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#fb7185" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                  </svg>

                  {/* Hover layer */}
                  <div className="absolute inset-0 flex">
                    {series.map((item) => (
                      <div
                        key={item.date}
                        className="relative h-full flex-1"
                        onMouseEnter={() => setHoveredDay(item)}
                        onMouseLeave={() => setHoveredDay(null)}
                      >
                        {hoveredDay?.date === item.date && (
                          <>
                            <span className="pointer-events-none absolute top-0 bottom-0 border-l border-dashed border-white/25" style={{ left: "50%" }} />
                            <span
                              className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-950 bg-emerald-300"
                              style={{ left: "50%", top: `${100 - ((cumulative ? item.cumIncome : item.income) / maxValue) * 100}%` }}
                            />
                            <span
                              className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-950 bg-rose-300"
                              style={{ left: "50%", top: `${100 - ((cumulative ? item.cumExpense : item.expense) / maxValue) * 100}%` }}
                            />
                            <div
                              className="pointer-events-none absolute bottom-full z-10 mb-2 w-max -translate-x-1/2 rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-[11px] shadow-xl"
                              style={{ left: "50%" }}
                            >
                              <p className="font-semibold text-white/85">{formatDayLabel(item.date)}</p>
                              {cumulative ? (
                                <>
                                  <p className="text-emerald-300">Intrări cumulate +{formatMoney(item.cumIncome)}</p>
                                  <p className="text-rose-300">Ieșiri cumulate -{formatMoney(item.cumExpense)}</p>
                                  <p className="text-white/60">Net {item.cumIncome - item.cumExpense >= 0 ? "+" : ""}{formatMoney(item.cumIncome - item.cumExpense)}</p>
                                </>
                              ) : (
                                <>
                                  <p className="text-emerald-300">Intrări +{formatMoney(item.income)}</p>
                                  <p className="text-rose-300">Ieșiri -{formatMoney(item.expense)}</p>
                                  <p className="text-white/60">Net {item.income - item.expense >= 0 ? "+" : ""}{formatMoney(item.income - item.expense)}</p>
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Day numbers */}
              <div className="mt-2 flex gap-2">
                <span className="hidden w-14 shrink-0 sm:block" />
                <div className="flex flex-1 text-center text-[9px] text-white/35">
                  {series.map((item) => (
                    <span key={item.date} className="flex-1">{Number(item.date.slice(8, 10))}</span>
                  ))}
                </div>
              </div>
            </section>

            {/* Category breakdown */}
            <section className="rounded-2xl border border-white/10 bg-slate-950/65 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white/80">Pe categorie</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryType("income")}
                    aria-pressed={categoryType === "income"}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${categoryType === "income" ? "border-emerald-300/50 bg-emerald-400/10 text-emerald-200" : "border-white/15 text-white/50 hover:bg-white/5"}`}
                  >
                    <span className="text-[9px]" aria-hidden="true">▲</span>
                    Intrări
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategoryType("expense")}
                    aria-pressed={categoryType === "expense"}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${categoryType === "expense" ? "border-rose-300/50 bg-rose-400/10 text-rose-200" : "border-white/15 text-white/50 hover:bg-white/5"}`}
                  >
                    <span className="text-[9px]" aria-hidden="true">▼</span>
                    Ieșiri
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {MONTHS.map((month) => {
                  const checked = categoryMonths.includes(month.value);
                  return (
                    <label
                      key={month.value}
                      title={month.label}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${checked ? "border-cyan-300/50 bg-cyan-400/10 text-cyan-100" : "border-white/10 text-white/45 hover:border-cyan-300/30 hover:text-cyan-200"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setCategoryMonths((current) => (
                          current.includes(month.value)
                            ? current.filter((value) => value !== month.value)
                            : [...current, month.value]
                        ))}
                        className="h-3 w-3 accent-cyan-400"
                      />
                      {month.label.slice(0, 3)}
                    </label>
                  );
                })}
              </div>

              {categoryTotals.length === 0 ? (
                <p className="mt-4 text-sm text-white/40">Nicio înregistrare {categoryType === "income" ? "de venit" : "de cheltuială"} pentru lunile selectate.</p>
              ) : (
                <>
                  <p className="mt-4 text-xs text-white/45">
                    Total {categoryType === "income" ? "intrări" : "ieșiri"}: <span className="font-semibold text-white/80">{formatMoney(categoryGrandTotal)}</span>
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {categoryTotals.map((item) => {
                      const share = categoryGrandTotal > 0 ? (item.total / categoryGrandTotal) * 100 : 0;
                      return (
                        <li key={item.category}>
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <span className="truncate text-white/70">{categoryDisplayName(item.category)}</span>
                            <span className="shrink-0 font-semibold text-white/85">
                              {formatMoney(item.total)}
                              <span className="ml-2 text-[10px] font-normal text-white/40">{share.toFixed(0)}%</span>
                            </span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                            <div
                              className={`h-full rounded-full ${categoryType === "income" ? "bg-emerald-400" : "bg-rose-400"}`}
                              style={{ width: `${(item.total / categoryMax) * 100}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </section>

            {/* Month comparison */}
            <section className="rounded-2xl border border-white/10 bg-slate-950/65 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-white/80">Comparație două luni · cumulativ</h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <MonthPickerButton value={compareA} onChange={setCompareA} ariaLabel="Luna A" />
                  <span className="text-white/40">vs</span>
                  <MonthPickerButton value={compareB} onChange={setCompareB} ariaLabel="Luna B" />
                </div>
              </div>

              {compareA === compareB || !monthA || !monthB ? (
                <p className="mt-4 text-sm text-white/40">Alege două luni diferite pentru comparație.</p>
              ) : (
                <>
                  {/* Totals + deltas */}
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {([
                      { label: "Intrări", a: monthA.totalIncome, b: monthB.totalIncome, higherIsBetter: true },
                      { label: "Ieșiri", a: monthA.totalExpense, b: monthB.totalExpense, higherIsBetter: false },
                      { label: "Net", a: monthA.totalIncome - monthA.totalExpense, b: monthB.totalIncome - monthB.totalExpense, higherIsBetter: true },
                    ] as Array<{ label: string; a: number; b: number; higherIsBetter: boolean }>).map((metric) => {
                      const delta = metric.b - metric.a;
                      const deltaClass = delta === 0
                        ? "text-white/40"
                        : (delta > 0) === metric.higherIsBetter ? "text-emerald-300" : "text-rose-300";
                      return (
                        <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
                          <p className="text-xs text-white/45">{metric.label}</p>
                          <div className="mt-2 flex items-center justify-center gap-4">
                            <span>
                              <span className="block text-[10px] text-white/35">{MONTHS.find((month) => month.value === compareA)?.label}</span>
                              <span className="block text-lg font-bold text-white/85">{formatMoney(metric.a)}</span>
                            </span>
                            <span className="text-white/25">·</span>
                            <span>
                              <span className="block text-[10px] text-white/35">{MONTHS.find((month) => month.value === compareB)?.label}</span>
                              <span className="block text-lg font-bold text-white/85">{formatMoney(metric.b)}</span>
                            </span>
                          </div>
                          <p className={`mt-1 text-xs font-semibold ${deltaClass}`}>
                            {delta >= 0 ? "+" : ""}{formatMoney(delta)}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Overlay chart */}
                  {(() => {
                    const maxCompare = Math.max(
                      1,
                      ...cumulativeSeries(monthA.days).map((point) => Math.max(point.income, point.expense)),
                      ...cumulativeSeries(monthB.days).map((point) => Math.max(point.income, point.expense)),
                    );
                    const maxLen = Math.max(monthA.days.length, monthB.days.length);
                    const pointsFor = (days: DayStat[], field: "income" | "expense") =>
                      cumulativeSeries(days)
                        .map((point, index) => `${(index / Math.max(maxLen - 1, 1)) * 100},${100 - (point[field] / maxCompare) * 100}`)
                        .join(" ");
                    return (
                      <>
                        <div className="mt-4 flex gap-2">
                          {/* Y-axis labels */}
                          <div className="relative hidden w-14 shrink-0 text-right text-[9px] text-white/35 sm:block" aria-hidden="true">
                            {[0, 25, 50, 75, 100].map((percent) => (
                              <span key={percent} className="absolute right-0 -translate-y-1/2" style={{ top: `${percent}%` }}>
                                {formatCompact(Math.round(maxCompare * (1 - percent / 100)))}
                              </span>
                            ))}
                          </div>

                          <div className="relative h-56 flex-1">
                            {[0, 25, 50, 75, 100].map((percent) => (
                              <div
                                key={percent}
                                className="absolute left-0 right-0 border-t border-white/[0.05]"
                                style={{ top: `${percent}%` }}
                              />
                            ))}
                            <svg
                              viewBox="0 0 100 100"
                              preserveAspectRatio="none"
                              className="absolute inset-0 h-full w-full overflow-visible"
                              aria-hidden="true"
                            >
                              {/* Month A: solid */}
                              <polyline points={pointsFor(monthA.days, "income")} fill="none" stroke="#34d399" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                              <polyline points={pointsFor(monthA.days, "expense")} fill="none" stroke="#fb7185" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                              {/* Month B: dashed */}
                              <polyline points={pointsFor(monthB.days, "income")} fill="none" stroke="#34d399" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                              <polyline points={pointsFor(monthB.days, "expense")} fill="none" stroke="#fb7185" strokeWidth="2" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
                            </svg>
                          </div>
                        </div>

                        {/* Legend */}
                        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-white/50">
                          <span className="flex items-center gap-1.5">
                            <svg viewBox="0 0 24 4" className="h-1 w-6" aria-hidden="true"><line x1="0" y1="2" x2="24" y2="2" stroke="#34d399" strokeWidth="3" /></svg>
                            Intrări
                          </span>
                          <span className="flex items-center gap-1.5">
                            <svg viewBox="0 0 24 4" className="h-1 w-6" aria-hidden="true"><line x1="0" y1="2" x2="24" y2="2" stroke="#fb7185" strokeWidth="3" /></svg>
                            Ieșiri
                          </span>
                          <span className="flex items-center gap-1.5">
                            <svg viewBox="0 0 24 4" className="h-1 w-6" aria-hidden="true"><line x1="0" y1="2" x2="24" y2="2" stroke="#ffffff" strokeWidth="3" /></svg>
                            {MONTHS.find((month) => month.value === compareA)?.label} (linie plină)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <svg viewBox="0 0 24 4" className="h-1 w-6" aria-hidden="true"><line x1="0" y1="2" x2="24" y2="2" stroke="#ffffff" strokeWidth="3" strokeDasharray="4 3" /></svg>
                            {MONTHS.find((month) => month.value === compareB)?.label} (linie întreruptă)
                          </span>
                        </div>
                      </>
                    );
                  })()}
                </>
              )}
            </section>



            {/* Extremes */}
            <section className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-slate-950/65 p-5 text-center">
                <p className="text-xs text-white/45">Cea mai scumpă zi</p>
                {busiestExpenseDay && busiestExpenseDay.expense > 0 ? (
                  <>
                    <p className="mt-2 text-2xl font-bold text-rose-200">{formatMoney(busiestExpenseDay.expense)}</p>
                    <p className="mt-1 text-xs text-white/40">{formatDayLabel(busiestExpenseDay.date)}</p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-white/40">Nicio cheltuială înregistrată</p>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/65 p-5 text-center">
                <p className="text-xs text-white/45">Cea mai bună zi</p>
                {busiestIncomeDay && busiestIncomeDay.income > 0 ? (
                  <>
                    <p className="mt-2 text-2xl font-bold text-emerald-200">{formatMoney(busiestIncomeDay.income)}</p>
                    <p className="mt-1 text-xs text-white/40">{formatDayLabel(busiestIncomeDay.date)}</p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-white/40">Niciun venit înregistrat</p>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}