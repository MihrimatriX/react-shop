import { expect, test, type Page } from "@playwright/test";

// Duman testi: vitrinin ana yolları açılıyor ve uçtan uca alışveriş tamamlanıyor mu?
// Göreli yollar ("shop", "cart") baseURL'e eklenir; böylece GitHub Pages alt yolunda da çalışır.

async function login(page: Page, email: string, password: string) {
  await page.goto("login");
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", password);
  await page.locator("input[name=password]").press("Enter");
  await expect(page).not.toHaveURL(/\/login/);
}

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("anasayfa: hero, flaş fırsatlar ve vitrin rafları @mobile", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("");
  await expect(page.getByRole("heading", { name: /Flaş fırsatlar/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Çok satanlar" })).toBeVisible();
  // Ürün görselleri gerçekten yükleniyor (SVG'ler build sırasında üretilir).
  const img = page.locator(".pcard img").first();
  await expect(img).toBeVisible();
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("canlı arama Türkçe karaktersiz yazımı bulur", async ({ page }) => {
  await page.goto("");
  await page.getByRole("combobox", { name: "Ürün ara" }).fill("kulaklik");
  await expect(page.getByRole("option").first()).toBeVisible();
  await page.getByRole("combobox", { name: "Ürün ara" }).press("Enter");
  await expect(page).toHaveURL(/shop.*q=kulaklik/);
  await expect(page.locator(".pcard").first()).toBeVisible();
});

test("mağaza: marka filtresi ve sıralama", async ({ page }) => {
  await page.goto("shop?categoryId=1");
  await expect(page.getByText("24 ürün listeleniyor")).toBeVisible();
  await page.locator(".facet input[type=checkbox]").first().click();
  await expect(page).toHaveURL(/brands=/);
  await expect(page.getByText(/^[1-9]\d? ürün listeleniyor$/)).toBeVisible();
  await expect(page.getByText("24 ürün listeleniyor")).toHaveCount(0);

  await page.locator(".shop__head select").selectOption("price:asc");
  await expect(page).toHaveURL(/sortBy=price/);
  const prices = async () =>
    (await page.locator(".pcard__price b").allInnerTexts()).map((t) => Number(t.replace(/[^\d,]/g, "").replace(",", ".")));
  await expect.poll(async () => {
    const n = await prices();
    return n.length > 1 && n.every((v, i) => i === 0 || n[i - 1] <= v);
  }).toBe(true);
});

test("ürün sayfası: beden seçmeden sepete eklenmez, giriş yapınca eklenir", async ({ page }) => {
  await login(page, "demo@kapidamart.com", "demo123");
  await page.goto("product/26");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Tişört");
  await page.getByRole("button", { name: "Sepete ekle" }).click();
  await expect(page.getByText("Lütfen beden seçin")).toBeVisible();

  await page.getByRole("radiogroup", { name: "Renk" }).getByRole("radio").nth(1).click();
  await page.getByRole("radiogroup", { name: "Beden" }).getByRole("radio", { disabled: false }).first().click();
  await page.getByRole("button", { name: "Sepete ekle" }).click();
  await expect(page.getByText("Sepete eklendi")).toBeVisible();
});

test("uçtan uca: kupon, kargo seçimi, 3D Secure ve sipariş takibi", async ({ page }) => {
  const errors = collectErrors(page);
  await login(page, "demo@kapidamart.com", "demo123");

  // Önceki koşular sepeti boşaltmış olabilir: bedensiz bir ürün eklenir.
  await page.goto("product/1");
  await page.getByRole("button", { name: "Sepete ekle" }).click();
  await expect(page.getByText("Sepete eklendi")).toBeVisible();

  await page.goto("cart");
  await expect(page.getByRole("heading", { name: /Sepetim/ })).toBeVisible();
  const applied = page.locator(".coupon-applied");
  if (!(await applied.isVisible())) {
    await page.locator(".coupon-chip:not([disabled])").first().click();
    await expect(applied).toBeVisible();
  }

  await page.getByRole("link", { name: "Sepeti onayla" }).first().click();
  await expect(page).toHaveURL(/checkout/);
  // Altbilgide de "Hızlı teslimat" geçiyor; seçim ödeme formuyla sınırlanır.
  await page.locator("#icerik").getByText("Hızlı teslimat", { exact: true }).click();
  await page.getByRole("checkbox").last().check();
  await page.getByRole("button", { name: /öde$/ }).click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("3D Secure");
  await dialog.locator("input").fill("000000");
  await dialog.getByRole("button", { name: "Onayla" }).click();
  await expect(dialog).toContainText(/hatalı|geçersiz/i);
  await dialog.locator("input").fill("123456");
  await dialog.getByRole("button", { name: "Onayla" }).click();

  await expect(page).toHaveURL(/orders\/detail/);
  await expect(page.getByText("Siparişin alındı, teşekkürler!")).toBeVisible();
  await page.getByRole("button", { name: /Sonraki adım/ }).click();
  await expect(page.locator(".status").filter({ hasText: "Hazırlanıyor" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("satıcı paneli: yalnızca admin girebilir, ürün güncellenir", async ({ page }) => {
  await login(page, "demo@kapidamart.com", "demo123");
  await page.goto("admin");
  await expect(page.getByText("Satıcı paneli")).toHaveCount(0);

  await page.evaluate(() => localStorage.removeItem("react-shop-auth"));
  await login(page, "admin@kapidamart.com", "admin123");
  await page.goto("admin");
  await expect(page.getByRole("heading", { name: "Genel bakış" })).toBeVisible();
  await expect(page.locator(".kpi").first()).toBeVisible();

  await page.goto("admin/products");
  const row = page.locator("tbody tr").first();
  const discount = row.locator("input").nth(1);
  // Durum sunucu belleğinde kalır; her koşuda farklı bir değer yazılır ki Kaydet etkinleşsin.
  await discount.fill((await discount.inputValue()) === "10" ? "15" : "10");
  await row.getByRole("button", { name: "Kaydet" }).click();
  await expect(page.getByText(/güncellendi/i)).toBeVisible();
});

test("karanlık mod tercihi kalıcı", async ({ page }) => {
  await page.goto("");
  await page.getByRole("button", { name: /Karanlık/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("mobil alt menü sepete götürür @mobile", async ({ page, isMobile }) => {
  test.skip(!isMobile, "yalnızca mobil");
  await page.goto("");
  await page.getByRole("navigation", { name: "Alt menü" }).getByRole("link", { name: /Sepetim/ }).click();
  await expect(page).toHaveURL(/cart/);
});
