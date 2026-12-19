// Conversii salary expectation între perioade (oră/zi/săptămână/lună).
// Constante: 8h/zi lucrătoare, 21 zile lucrătoare/lună, 52 săptămâni/an.

export const SALARY_CURRENCIES = ["RON", "EUR", "USD", "GBP"] as const;

export const SALARY_PERIOD_KEYS = ["hour", "day", "week", "month"] as const;
export type SalaryPeriod = (typeof SALARY_PERIOD_KEYS)[number];

export const SALARY_PERIOD_LABELS: Record<string, string> = {
  hour: "/oră",
  day: "/zi",
  week: "/săptămână",
  month: "/lună",
};

const HOURS_PER_DAY = 8;
const WORK_DAYS_PER_MONTH = 21;
const WEEKS_PER_MONTH = 52 / 12;

export function salaryToMonthly(value: number, period: string): number {
  switch (period) {
    case "hour":
      return value * HOURS_PER_DAY * WORK_DAYS_PER_MONTH;
    case "day":
      return value * WORK_DAYS_PER_MONTH;
    case "week":
      return value * WEEKS_PER_MONTH;
    default:
      return value;
  }
}

export function monthlyToSalary(monthly: number, period: string): number {
  switch (period) {
    case "hour":
      return monthly / (HOURS_PER_DAY * WORK_DAYS_PER_MONTH);
    case "day":
      return monthly / WORK_DAYS_PER_MONTH;
    case "week":
      return monthly / WEEKS_PER_MONTH;
    default:
      return monthly;
  }
}

export function formatSalaryValue(value: number): string {
  return Math.round(value).toLocaleString("ro-RO");
}

/**
 * Linie de conversii, ex.: "1.000 /zi · 4.333 /săptămână · 21.000 /lună · 125 /oră (RON)"
 *arate întotdeauna toate cele 4 perioade, pornind de la valoarea introdusă.
 */
export function salaryConversionsLine(value: number, period: string, currency: string): string {
  const monthly = salaryToMonthly(value, period);
  const parts = SALARY_PERIOD_KEYS.map(p => `${formatSalaryValue(monthlyToSalary(monthly, p))} ${SALARY_PERIOD_LABELS[p]}`);
  return `${parts.join(" · ")} (${currency})`;
}