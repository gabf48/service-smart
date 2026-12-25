import type {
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

  const overridesByOccurrence = new Map(
    overrides.map((override) => [
      `${override.recurring_payment_id}:${override.occurrence_date}`,
      Number(override.actual_amount),
    ]),
  );

  for (const payment of recurringPayments) {
    if (!payment.is_active) continue;

    const firstOccurrenceDate = payment.start_date > startDate ? payment.start_date : startDate;
    const lastOccurrenceDate = payment.end_date && payment.end_date < endDate
      ? payment.end_date
      : endDate;
    if (firstOccurrenceDate > lastOccurrenceDate) continue;

    const addOccurrence = (date: string) => {
      const occurrenceKey = `${payment.id}:${date}`;
      const overrideAmount = overridesByOccurrence.get(occurrenceKey);
      activities.push({
        id: occurrenceKey,
        date,
        account_code: payment.account_code,
        entry_type: payment.entry_type,
        title: payment.title,
        amount: overrideAmount ?? Number(payment.amount),
        category: payment.category,
        planned: true,
        recurring_payment_id: payment.id,
        base_amount: Number(payment.amount),
        overridden: overrideAmount !== undefined,
      });
    };

    if (payment.frequency === "daily") {
      const date = new Date(`${firstOccurrenceDate}T00:00:00Z`);
      while (date.toISOString().slice(0, 10) <= lastOccurrenceDate) {
        addOccurrence(date.toISOString().slice(0, 10));
        date.setUTCDate(date.getUTCDate() + 1);
      }
      continue;
    }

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
          addOccurrence(date);
        }
      }

      monthCursor.setUTCMonth(month + 1);
    }
  }

  return activities;
}

export function signedAmount(activity: Pick<FinanceActivity, "amount" | "entry_type">) {
  if (activity.entry_type === "transfer") return 0;
  return activity.entry_type === "income" ? activity.amount : -activity.amount;
}
