import { test, expect } from "@playwright/test";
import {
  salaryToMonthly,
  monthlyToSalary,
  formatSalaryValue,
  salaryConversionsLine,
  SALARY_PERIOD_LABELS,
} from "../../../lib/service/salary";

/**
 * Teste unit (fără browser/DB) pentru conversiile salariale din aplicații.
 * Reguli: 8h/zi, 21 zile lucrătoare/lună, 52 săptămâni/an.
 */
test.describe("@admin @service salary conversions", () => {
  test("zi → lună: 1000/zi = 21.000/lună", () => {
    expect(salaryToMonthly(1000, "day")).toBe(21000);
  });

  test("lună → zi: 21.000/lună = 1.000/zi", () => {
    expect(monthlyToSalary(21000, "day")).toBe(1000);
  });

  test("oră → lună: 100/oră = 16.800/lună", () => {
    expect(salaryToMonthly(100, "hour")).toBe(100 * 8 * 21);
  });

  test("oră → zi: 100/oră = 800/zi", () => {
    expect(monthlyToSalary(salaryToMonthly(100, "hour"), "day")).toBe(800);
  });

  test("săptămână → lună: 500/săpt ≈ 2.167/lună", () => {
    expect(salaryToMonthly(500, "week")).toBeCloseTo((52 / 12) * 500, 1);
  });

  test("roundtrip: oră → lună → oră păstrează valoarea", () => {
    expect(monthlyToSalary(salaryToMonthly(125, "hour"), "hour")).toBe(125);
  });

  test("lună rămâne neschimbată", () => {
    expect(salaryToMonthly(5000, "month")).toBe(5000);
    expect(monthlyToSalary(5000, "month")).toBe(5000);
  });

  test("linia de conversii conține toate cele 4 perioade și moneda", () => {
    const line = salaryConversionsLine(1000, "day", "EUR");
    for (const period of ["hour", "day", "week", "month"]) {
      expect(line).toContain(SALARY_PERIOD_LABELS[period]);
    }
    expect(line).toContain("(EUR)");
    expect(line).toContain("21.000"); // conversia pe lună
  });

  test("formatSalaryValue rotunjește și formatează cu separator mii", () => {
    expect(formatSalaryValue(2166.67)).toBe("2.167");
    expect(formatSalaryValue(1234.4)).toBe("1.234");
  });
});