import { test, expect, uniqueText } from "./service.fixture";

/**
 * Flux minimal E2E pentru pagina /applications (job applications):
 * creare cu EUR/zi → verifică în tabel → editare (modalul se închide singur) → ștergere cu modal.
 *
 * Notă: contul de test trebuie să aibă acces în profiles.admin_menu_access ('applications': true),
 * altfel este redirecționat pe /service și testele se sar automat.
 */
test.describe.serial("@admin @service applications", () => {
  let companyName: string;
  let positionTitle: string;

  test.beforeEach(async ({ page }) => {
    await page.goto("/applications");
    test.skip(
      !page.url().includes("/applications"),
      "Contul de test nu are acces la pagina Aplicații (admin_menu_access)"
    );
    await expect(page.getByRole("heading", { name: /Aplicații Job - Admin/ })).toBeVisible();
  });

  test("create → edit (auto-close) → delete", async ({ page }) => {
    companyName = uniqueText("PW App Co");
    positionTitle = uniqueText("PW Dev App");

    // --- CREATE ---
    await page.getByRole("button", { name: /Aplicatie nouă/ }).click();
    const modal = page.locator("h2:has-text('Nouă aplicație')").locator("xpath=ancestor::div[contains(@class,'bg-gray-900')][1]");
    await expect(modal).toBeVisible({ timeout: 5000 });

    // Companie nouă via fluxul "+"
    await modal.locator("select").first().selectOption("__new__");
    await modal.getByPlaceholder("Nume companie").fill(companyName);
    await modal.locator("button.bg-green-600").click();
    await expect(modal.locator("select").first()).not.toHaveValue("__new__", { timeout: 10000 });

    await modal.locator("select").nth(1).selectOption({ label: "Aplicat" });

    // Poziție (singurul input text din modal)
    await modal.locator("form input[type='text'], form input:not([type])").first().fill(positionTitle);

    // Salariu: 1000, EUR, per zi
    await modal.locator("input[type='number']").first().fill("1000");
    await modal.locator("select").filter({ has: page.locator("option[value='EUR']") }).selectOption("EUR");
    await modal.locator("select").filter({ has: page.locator("option[value='day']") }).selectOption("day");

    // Conversia live apare în formular
    await expect(modal.getByTestId("salary-conversions")).toContainText("/zi", { timeout: 3000 });
    await expect(modal.getByTestId("salary-conversions")).toContainText("(EUR)", { timeout: 3000 });

    await modal.getByRole("button", { name: /Creează aplicație/ }).click();
    await expect(modal).toBeHidden({ timeout: 10000 });

    // Rândul apărut în tabel, cu moneda afișată corect
    const row = page.locator("tr", { hasText: positionTitle });
    await expect(row).toBeVisible({ timeout: 5000 });
    await expect(row).toContainText("EUR", { timeout: 3000 });
    await expect(row.getByText("Aplicat", { exact: true })).toHaveCSS("background-color", "rgb(31, 111, 235)");
    const rejectionStat = page.locator('[data-testid="application-stats"] > div').filter({ hasText: "Refuzuri" }).locator("p.text-2xl");
    await expect(rejectionStat).toBeVisible();
    const initialRejections = Number(await rejectionStat.innerText());

    await row.click();
    await expect(page.getByRole("heading", { name: "Schimbă stadiul" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Mod editare" })).toHaveCount(0);
    await page.getByRole("button", { name: "Închide detaliile aplicației" }).click();

    // --- EDIT (modalul trebuie să se închidă automat la salvare) ---
    await row.locator("button[title='Editează']").click();
    const editModal = page.locator("h2:has-text('Editează aplicație')").locator("xpath=ancestor::div[contains(@class,'bg-gray-900')][1]");
    await expect(editModal).toBeVisible({ timeout: 5000 });

    const editedTitle = `${positionTitle}-EDIT`;
    await editModal.locator("form input[type='text'], form input:not([type])").first().fill(editedTitle);
    await editModal.locator("select").nth(1).selectOption({ label: "Respins de ei" });
    await editModal.getByRole("button", { name: /Salvează modificările/ }).click();

    await expect(editModal).toBeHidden({ timeout: 10000 });
    await expect(page.locator("tr", { hasText: editedTitle })).toBeVisible({ timeout: 5000 });
    await expect(rejectionStat).toHaveText(String(initialRejections + 1), { timeout: 5000 });

    // --- DELETE (modal de confirmare, nu confirm nativ) ---
    const editedRow = page.locator("tr", { hasText: editedTitle });
    await editedRow.locator("button[title='Șterge']").click();
    const deleteModal = page.getByTestId("application-delete-modal");
    await expect(deleteModal).toBeVisible({ timeout: 3000 });
    await deleteModal.getByTestId("application-delete-modal-ok").click();
    await expect(deleteModal).toBeHidden({ timeout: 10000 });
    await expect(page.locator("tr", { hasText: editedTitle })).toBeHidden({ timeout: 5000 });
    await expect(rejectionStat).toHaveText(String(initialRejections), { timeout: 5000 });

    // Cleanup: șterge compania creată (tabul Companii)
    await page.getByRole("button", { name: /Companii/ }).click();
    const companyRow = page.locator("tr", { hasText: companyName });
    await expect(companyRow).toBeVisible({ timeout: 15000 });
    await companyRow.getByRole("checkbox", { name: `Selectează compania ${companyName}` }).check();
    await page.getByRole("button", { name: /Șterge companiile selectate \(1\)/ }).click();
    const bulkDeleteModal = page.getByTestId("application-bulk-delete-companies-modal");
    await expect(bulkDeleteModal).toBeVisible({ timeout: 3000 });
    await bulkDeleteModal.getByTestId("application-bulk-delete-companies-modal-ok").click();
    await expect(bulkDeleteModal).toBeHidden({ timeout: 10000 });
    await expect(companyRow).toBeHidden({ timeout: 5000 });

    // Regression: stergerea bulk trebuie să persistă după reîncărare pagina
    // (fără policy-ul de DELETE pe service_application_companies, rândurile nu
    // erau șterse de server și reapareau după refresh).
    await page.goto(page.url());
    await page.getByRole("button", { name: /Companii/ }).click();
    await expect(companyRow).toBeHidden({ timeout: 5000 });
  });
});