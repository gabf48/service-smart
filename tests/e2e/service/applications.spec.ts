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

    // --- EDIT (modalul trebuie să se închidă automat la salvare) ---
    await row.locator("button[title='Editează']").click();
    const editModal = page.locator("h2:has-text('Editează aplicație')").locator("xpath=ancestor::div[contains(@class,'bg-gray-900')][1]");
    await expect(editModal).toBeVisible({ timeout: 5000 });

    const editedTitle = `${positionTitle}-EDIT`;
    await editModal.locator("form input[type='text'], form input:not([type])").first().fill(editedTitle);
    await editModal.getByRole("button", { name: /Salvează modificările/ }).click();

    await expect(editModal).toBeHidden({ timeout: 10000 });
    await expect(page.locator("tr", { hasText: editedTitle })).toBeVisible({ timeout: 5000 });

    // --- DELETE (modal de confirmare, nu confirm nativ) ---
    const editedRow = page.locator("tr", { hasText: editedTitle });
    await editedRow.locator("button[title='Șterge']").click();
    const deleteModal = page.getByTestId("application-delete-modal");
    await expect(deleteModal).toBeVisible({ timeout: 3000 });
    await deleteModal.getByTestId("application-delete-modal-ok").click();
    await expect(deleteModal).toBeHidden({ timeout: 10000 });
    await expect(page.locator("tr", { hasText: editedTitle })).toBeHidden({ timeout: 5000 });

    // Cleanup: șterge compania creată (tabul Companii)
    await page.getByRole("button", { name: /Companii/ }).click();
    const companyRow = page.locator("tr", { hasText: companyName });
    await expect(companyRow).toBeVisible({ timeout: 15000 });
    await companyRow.locator("button[title='Șterge']").click();
    await expect(page.getByTestId("application-delete-modal")).toBeVisible({ timeout: 3000 });
    await page.getByTestId("application-delete-modal-ok").click();
    await expect(page.getByTestId("application-delete-modal")).toBeHidden({ timeout: 10000 });
  });
});