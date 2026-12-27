import type {
  FinanceAccountCode,
  FinanceActivity,
  FinanceEntry,
  FinanceOccurrenceOverride,
  FinanceRecurringPayment,
} from "../_types/personalFinance";

export function getYearDates(year: number): string[] {
  const dates: string[] = [];
  const date = new Date(Date.UTC(year, 0, 1));

  while (date.getUTCFullYear() === year) {
    dates.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }

  return dates;
}

export function getDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const date = new Date(`${startDate}T00:00:00Z`);

  while (date.toISOString().slice(0, 10) <= endDate) {
    dates.push(date.toISOString().slice(0, 10));
    date.setUTCDate(date.getUTCDate() + 1);
  }

  return dates;
}

export function getFinanceActivities(
  startDate: string,
  endDate: string,
  entries: FinanceEntry[],
  recurringPayments: FinanceRecurringPayment[],
  overrides: FinanceOccurrenceOverride[],
): FinanceActivity[] {
  const activities: FinanceActivity[] = entries
    .filter((entry) => entry.entry_date >= startDate && entry.entry_date <= endDate)
    .map((entry) => ({
      id: entry.id,
      date: entry.entry_date,
      account_code: entry.account_code,
      destination_account_code: entry.destination_account_code ?? null,
      entry_type: entry.entry_type,
      title: entry.title,
      amount: Number(entry.amount),
      category: entry.category,
      planned: entry.is_planned,
    }));

  for (const payment of recurringPayments) {
    if (!payment.is_active) continue;

    const firstOccurrenceDate = payment.start_date > startDate ? payment.start_date : startDate;
    const lastOccurrenceDate = payment.end_date && payment.end_date < endDate
      ? payment.end_date
      : endDate;
    if (firstOccurrenceDate > lastOccurrenceDate) continue;

    const amountByDate = new Map<string, number>();
    const accountByDate = new Map<string, FinanceAccountCode>();
    const deletedDates = new Set<string>();
    const movedAway = new Set<string>();
    const movedIn: Array<{ source: string; target: string; amount: number; account_code?: FinanceAccountCode | null }> = [];
    for (const override of overrides) {
      if (override.recurring_payment_id !== payment.id) continue;
      if (override.deleted) {
        deletedDates.add(override.occurrence_date);
        continue;
      }
      amountByDate.set(override.occurrence_date, Number(override.actual_amount));
      if (override.account_code) accountByDate.set(override.occurrence_date, override.account_code);
      if (override.moved_to_date) {
        movedAway.add(override.occurrence_date);
        movedIn.push({
          source: override.occurrence_date,
          target: override.moved_to_date,
          amount: Number(override.actual_amount),
          account_code: override.account_code,
        });
      }
    }

    const paymentOccurrences: FinanceActivity[] = [];
    const addOccurrence = (date: string) => {
      if (deletedDates.has(date)) return;
      const overrideAmount = amountByDate.get(date);
      const movedMeta = movedIn.find((item) => item.target === date);
      paymentOccurrences.push({
        id: movedMeta ? `${payment.id}:moved:${date}` : `${payment.id}:${date}`,
        date,
        account_code: accountByDate.get(date) ?? payment.account_code,
        entry_type: payment.entry_type,
        title: payment.title,
        amount: movedMeta
          ? movedMeta.amount
          : overrideAmount ?? Number(payment.amount),
        category: payment.category,
        planned: true,
        recurring_payment_id: payment.id,
        base_amount: Number(payment.amount),
        overridden: overrideAmount !== undefined || movedMeta !== undefined,
        moved_from_date: movedMeta ? movedMeta.source : null,
      });
    };

    const generateRegularOccurrence = (date: string) => {
      if (movedAway.has(date)) return;
      if (date < firstOccurrenceDate || date > lastOccurrenceDate) return;
      addOccurrence(date);
    };

    if (payment.frequency === "daily") {
      const date = new Date(`${firstOccurrenceDate}T00:00:00Z`);
      while (date.toISOString().slice(0, 10) <= lastOccurrenceDate) {
        generateRegularOccurrence(date.toISOString().slice(0, 10));
        date.setUTCDate(date.getUTCDate() + 1);
      }
    } else {
      const monthCursor = new Date(
        Date.UTC(
          Number(firstOccurrenceDate.slice(0, 4)),
          Number(firstOccurrenceDate.slice(5, 7)) - 1,
          1,
        ),
      );
      const lastMonth = lastOccurrenceDate.slice(0, 7);
      while (monthCursor.toISOString().slice(0, 7) <= lastMonth) {
        const year = monthCursor.getUTCFullYear();
        const month = monthCursor.getUTCMonth();
        const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
        const monthOccurrences = new Set<string>();

        for (const paymentDay of payment.payment_days) {
          const dueDay = Math.min(paymentDay, lastDay);
          const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(dueDay).padStart(2, "0")}`;
          if (date >= firstOccurrenceDate && date <= lastOccurrenceDate && !monthOccurrences.has(date)) {
            monthOccurrences.add(date);
            generateRegularOccurrence(date);
          }
        }

        monthCursor.setUTCMonth(month + 1);
      }
    }

    // Occurrences moved onto a new date (by a per-occurrence override).
    for (const { source, target, amount, account_code } of movedIn) {
      if (target < startDate || target > endDate) continue;
      if (target < firstOccurrenceDate || target > lastOccurrenceDate) continue;
      const existing = paymentOccurrences.find((item) =>
        item.id === `${payment.id}:${target}` || item.id === `${payment.id}:moved:${target}`);
      if (existing) {
        // The target date is already served by this payment (a regular
        // occurrence, or another move landing on the same date): keep a
        // single entry, showing it as adjusted since the amounts differ.
        if (amount !== Number(payment.amount) && amount !== existing.amount) {
          existing.overridden = true;
        }
        continue;
      }
      const overrideAmount = amountByDate.get(target);
      paymentOccurrences.push({
        id: `${payment.id}:moved:${target}`,
        date: target,
        account_code: account_code ?? payment.account_code,
        entry_type: payment.entry_type,
        title: payment.title,
        amount: overrideAmount ?? amount,
        category: payment.category,
        planned: true,
        recurring_payment_id: payment.id,
        base_amount: Number(payment.amount),
        overridden: overrideAmount !== undefined,
        moved_from_date: source,
      });
    }

    activities.push(...paymentOccurrences);
  }

  return activities;
}

export function signedAmount(activity: Pick<FinanceActivity, "amount" | "entry_type">) {
  if (activity.entry_type === "transfer") return 0;
  return activity.entry_type === "income" ? activity.amount : -activity.amount;
}
