import assert from "node:assert/strict";
import test from "node:test";
import { parseFinanceCsv } from "./financeCsvImport";

test("parses account entries, food category, planned status, and opening balances", () => {
  const csv = [
    "01.12.2026,ING,100,BT,100,Cash,10,Revolut R,20,230,,,",
    ',\"Profi, centru\",-10,salar,50,,,,,,-10,mancare',
    "02.12.2026,,90,,150,,10,,20,270,,,",
  ].join("\n");
  const preview = parseFinanceCsv(csv, {
    today: "2026-12-01",
    fingerprint: "test-file",
  });

  assert.deepEqual(preview.openingBalances, {
    ing: "100",
    bt: "100",
    cash: "10",
    revolut: "20",
  });
  assert.equal(preview.entries.length, 2);
  assert.equal(preview.entries[0].title, "Profi, centru");
  assert.equal(preview.entries[0].category, "food");
  assert.equal(preview.entries[0].is_planned, false);
  assert.equal(preview.entries[1].category, "income");
  assert.equal(preview.entries[1].is_planned, false);
  assert.equal(preview.snapshots.length, 8);
  assert.deepEqual(preview.warnings, []);
});

test("deduplicates the same planned transaction in monthly and daily sections", () => {
  const csv = [
    "01.02.2027,,100,,100,,10,,20,230,,,",
    ",mancare,-120,,,,,,,,,",
    "1 februarie 2027,,100,,100,,10,,20,230,,,",
    ",mancare,-120,,,,,,,,,",
  ].join("\n");
  const preview = parseFinanceCsv(csv, {
    today: "2026-12-23",
    fingerprint: "test-file",
  });

  assert.equal(preview.entries.length, 1);
  assert.equal(preview.entries[0].is_planned, true);
  assert.equal(preview.duplicateCount, 1);
  assert.equal(preview.snapshots.filter((snapshot) => snapshot.snapshot_date === "2027-02-01").length, 8);
  assert.ok(preview.snapshots.some((snapshot) => snapshot.snapshot_kind === "monthly"));
  assert.ok(preview.snapshots.some((snapshot) => snapshot.snapshot_kind === "daily"));
});
