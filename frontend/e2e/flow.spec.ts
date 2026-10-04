import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

/**
 * End-to-end coverage of the real product flow against a running API.
 *
 * Order matters: the suite registers a supplier, then verifies it as admin,
 * then has a buyer match it. Because the suite writes real rows, follow it with
 * `python3 backend/scripts/purge_db.py`.
 */

const API = process.env.E2E_API_URL || "http://localhost:8000";

/**
 * Read ADMIN_TOKEN straight from backend/.env. Env vars set in a WSL shell do not
 * reliably reach the Windows-side Playwright worker, and the token must never be
 * committed to the repo.
 */
function readAdminToken(): string {
  if (process.env.E2E_ADMIN_TOKEN) return process.env.E2E_ADMIN_TOKEN;
  const envPath = path.resolve(process.cwd(), "..", "backend", ".env");
  const match = readFileSync(envPath, "utf8").match(/^ADMIN_TOKEN=(.*)$/m);
  if (!match) throw new Error(`ADMIN_TOKEN not found in ${envPath}`);
  return match[1].trim();
}

const ADMIN_TOKEN = readAdminToken();

/** Unique per run so repeat runs never collide on the phone-uniqueness rule. */
const RUN = String(Date.now()).slice(-7);
const SUPPLIER_PHONE = `98${RUN}1`;
const TRANSPORT_PHONE = `97${RUN}2`;

/**
 * next-themes runs with enableSystem={false}, so Playwright's colorScheme
 * emulation does NOT switch the theme. Seed the key next-themes actually reads.
 */
test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.project.name.includes("dark")) {
    await page.addInitScript(() => {
      window.localStorage.setItem("theme", "dark");
    });
  }
});

const SUPPLIER = {
  name: `E2E Kraft Traders ${RUN}`,
  description: "120 GSM brown kraft paper rolls and sheets, weekly dispatch across Meerut",
  phone: SUPPLIER_PHONE,
  gst: "09E2ETEST01A1Z1",
};

const TRANSPORT = {
  name: `E2E Carrier ${RUN}`,
  phone: TRANSPORT_PHONE,
};

/**
 * Next.js injects its own `<div role="alert" id="__next-route-announcer__">`, so a
 * bare getByRole("alert") is ambiguous. Our inline error panel is always a
 * `<p role="alert">`, which disambiguates it.
 */
function errorPanel(page: import("@playwright/test").Page) {
  return page.locator('p[role="alert"]');
}

async function apiAsAdmin(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Token": ADMIN_TOKEN,
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    throw new Error(`${path} → ${res.status} ${await res.text()}`);
  }
  return res.json();
}

async function findBusinessByPhone(phone: string) {
  const all = (await apiAsAdmin("/api/businesses?view=admin")) as {
    phone: string;
    id: number;
    verification_state: string;
  }[];
  return all.find((b) => b.phone.replace(/\D/g, "").endsWith(phone.replace(/\D/g, "")));
}

async function findPartnerByPhone(phone: string) {
  const all = (await apiAsAdmin("/api/admin/transport-partners")) as {
    phone: string;
    id: number;
  }[];
  return all.find((p) => p.phone.replace(/\D/g, "").endsWith(phone.replace(/\D/g, "")));
}

/* ------------------------------------------------------------------------- */
/*  1. Public surfaces render and the empty directory is honest              */
/* ------------------------------------------------------------------------- */

test("landing page explains the product and links to the core flows", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("Source packaging stock locally");
  await expect(page.getByText("transport fee only").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Post a requirement/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Register your business/i }).first()).toBeVisible();

  // Personas and fleet coverage are on the page.
  await expect(page.getByRole("heading", { name: /Three sides of one local trade/i })).toBeVisible();
  await expect(page.getByText("Chota Hathi").first()).toBeVisible();
  await expect(page.getByText("E-rickshaw").first()).toBeVisible();

  // The team area must never be part of the public header, at any viewport.
  const header = page.getByRole("banner");
  await expect(header).not.toContainText("Admin");
  await expect(header.getByRole("link", { name: /Team/i })).toHaveCount(0);
  // It stays reachable from the footer instead.
  await expect(page.getByRole("contentinfo").getByRole("link", { name: /Team/i })).toBeVisible();
});

test("header collapses into a working mobile menu", async ({ page, isMobile }) => {
  test.skip(!isMobile, "mobile-only assertion");

  await page.goto("/");
  const menu = page.getByRole("button", { name: /open menu/i });
  await expect(menu).toBeVisible();

  await menu.click();
  const drawer = page.getByRole("navigation", { name: "Mobile" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: /Supplier Workspace/i })).toBeVisible();

  // Tapping a link navigates and closes the drawer.
  await drawer.getByRole("link", { name: /Directory/i }).click();
  await expect(page).toHaveURL(/\/directory$/);
  await expect(drawer).toBeHidden();
});

test("directory settles on real content, never a stuck spinner", async ({ page }) => {
  await page.goto("/directory");
  await expect(page.getByRole("heading", { name: "Supplier directory" })).toBeVisible();

  // The database may or may not hold verified rows depending on whether this is a
  // fresh run, so assert the settled state: either the empty state or the card list.
  const empty = page.getByText("No verified suppliers yet");
  const list = page.getByRole("list", { name: "Verified suppliers" });
  await expect(empty.or(list)).toBeVisible();

  await expect(page.getByText("Loading verified suppliers…")).toBeHidden();
});

test("directory empty state invites the first registration", async ({ page }) => {
  // Runs against a database with no verified rows — guaranteed by the purge script.
  const publicList = await fetch(`${API}/api/businesses`).then((r) => r.json() as Promise<unknown[]>);
  test.skip(publicList.length > 0, "database already has verified suppliers");

  await page.goto("/directory");
  await expect(page.getByText("No verified suppliers yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Register your business" }).first()).toBeVisible();
});

test("theme toggle flips the html class and persists", async ({ page }, testInfo) => {
  await page.goto("/");
  const html = page.locator("html");

  const startedDark = (await html.getAttribute("class"))?.includes("dark") ?? false;

  // The toggle must offer the opposite of the current theme.
  await page.getByRole("button", { name: startedDark ? /light mode/i : /dark mode/i }).click();
  await expect(html).toHaveClass(startedDark ? /^((?!dark).)*$/ : /dark/);

  // And it must survive a reload. Skipped in the dark project, whose beforeEach
  // re-seeds localStorage on every navigation and would undo the toggle.
  if (!testInfo.project.name.includes("dark")) {
    await page.reload();
    await expect(html).toHaveClass(startedDark ? /^((?!dark).)*$/ : /dark/);
  }
});

/* ------------------------------------------------------------------------- */
/*  2. Registration                                                          */
/* ------------------------------------------------------------------------- */

test.describe("registration", () => {
  test("supplier registers and is told it stays unverified", async ({ page }) => {
    await page.goto("/register");

    await page.getByLabel("Business name").fill(SUPPLIER.name);
    await page.getByLabel("Phone").fill(SUPPLIER_PHONE);
    await page.getByLabel("Category").selectOption("kraft_paper");
    await page.getByLabel("What you supply").fill(SUPPLIER.description);
    await page.getByLabel("GST number").fill(SUPPLIER.gst);

    await page.getByRole("button", { name: /register as supplier/i }).click();
    await expect(page.getByRole("heading", { name: /registration received/i })).toBeVisible();
    await expect(page.getByText(/call to verify/i)).toBeVisible();
  });

  test("transport partner registers", async ({ page }) => {
    await page.goto("/register");
    await page.getByRole("tab", { name: "Transport" }).click();

    await page.getByLabel(/operator or fleet name/i).fill(TRANSPORT.name);
    await page.getByLabel("Phone").fill(TRANSPORT_PHONE);
    await page.getByLabel("Vehicle type").selectOption("tempo");

    await page.getByRole("button", { name: /register vehicle/i }).click();
    await expect(page.getByRole("heading", { name: /registration received/i })).toBeVisible();
  });

  test("short phone number is rejected client-side", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Business name").fill("Too Short Phone Co");
    await page.getByLabel("Phone").fill("12345");
    await page.getByRole("button", { name: /register as supplier/i }).click();
    await expect(errorPanel(page)).toContainText(/valid phone number/i);
  });
});

/* ------------------------------------------------------------------------- */
/*  3. Unverified data stays hidden                                          */
/* ------------------------------------------------------------------------- */

test("unverified supplier is invisible to buyers", async ({ page }) => {
  const supplier = await findBusinessByPhone(SUPPLIER_PHONE);
  expect(supplier).toBeTruthy();
  expect(supplier!.verification_state).not.toBe("verified");

  await page.goto("/directory");
  await expect(page.getByText(SUPPLIER.name)).toHaveCount(0);
});

test("an unverified supplier cannot be matched", async ({ page }) => {
  const rfq = (await (
    await fetch(`${API}/api/rfq`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: `E2E probe ${RUN}: 500kg brown kraft paper rolls 120 GSM weekly`,
        quantity: "500 kg",
        category: "kraft_paper",
        buyer_name: "E2E Probe",
      }),
    })
  ).json()) as { id: number };

  await page.goto(`/rfq/${rfq.id}/matches`);
  await expect(page.getByText(SUPPLIER.name)).toHaveCount(0);
});

/* ------------------------------------------------------------------------- */
/*  4. Admin: token gate, verification, import                               */
/* ------------------------------------------------------------------------- */

test.describe("admin", () => {
  test("rejects a wrong token and accepts the real one", async ({ page }) => {
    await page.goto("/admin");

    await page.getByLabel("Admin token").fill("definitely-not-the-token");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(errorPanel(page)).toContainText(/rejected/i);

    await page.getByLabel("Admin token").fill(ADMIN_TOKEN);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Admin dashboard" })).toBeVisible();
  });

  test("verifies the supplier and the fleet, which makes them visible", async ({ page }) => {
    const supplier = await findBusinessByPhone(SUPPLIER_PHONE);
    const partner = await findPartnerByPhone(TRANSPORT_PHONE);
    expect(supplier).toBeTruthy();
    expect(partner).toBeTruthy();

    // Businesses tab
    await page.goto("/admin");
    await page.getByLabel("Admin token").fill(ADMIN_TOKEN);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("tab", { name: /Businesses/ }).click();

    const supplierRow = page.getByRole("row").filter({ hasText: SUPPLIER.name });
    await expect(supplierRow).toBeVisible();
    await supplierRow.getByRole("button", { name: "Verify" }).click();
    await expect(supplierRow.getByText("Verified")).toBeVisible();

    // Fleet tab
    await page.getByRole("tab", { name: /Fleet/ }).click();
    const partnerRow = page.getByRole("row").filter({ hasText: TRANSPORT.name });
    await expect(partnerRow).toBeVisible();
    await partnerRow.getByRole("button", { name: "Verify" }).click();
    await expect(partnerRow.getByText("Verified")).toBeVisible();
  });

  test("offers a downloadable, empty field-visit template", async ({ page }) => {
    await page.goto("/admin");
    await page.getByLabel("Admin token").fill(ADMIN_TOKEN);
    await page.getByRole("button", { name: "Sign in" }).click();

    await page.getByRole("tab", { name: "Import" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /download \.xlsx template/i }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("staract-field-visit-template.xlsx");
  });
});

test("verified supplier now appears in the buyer directory", async ({ page }) => {
  await page.goto("/directory");
  const card = page
    .getByRole("listitem")
    .filter({ hasText: SUPPLIER.name });
  await expect(card).toBeVisible();
  await expect(card.getByText("Verified")).toBeVisible();
  await expect(card.getByText("GST registered")).toBeVisible();
});

/* ------------------------------------------------------------------------- */
/*  5. The full trade flow                                                   */
/* ------------------------------------------------------------------------- */

test("buyer posts a requirement, gets matched, orders and books transport", async ({ page }) => {
  await page.goto("/rfq");

  await page
    .getByLabel("What do you need?")
    .fill(`Need 500kg brown kraft paper rolls, 120 GSM, weekly for our box plant. Ref ${RUN}.`);
  await page.getByLabel("Quantity").fill("500 kg");
  await page.getByLabel("Your business name").fill(`E2E Buyer ${RUN}`);
  await page.getByRole("button", { name: /kraft paper/i }).click();

  await page.getByRole("button", { name: /find matching suppliers/i }).click();
  await expect(page).toHaveURL(/\/rfq\/\d+\/matches$/);

  // Background matching finishes and the verified supplier is ranked.
  const supplierCard = page.getByRole("heading", { name: SUPPLIER.name });
  await expect(supplierCard).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/verified supplier/i).first()).toBeVisible();
  await expect(page.getByText(/transport fee only/i).first()).toBeVisible();

  await page
    .getByRole("listitem")
    .filter({ hasText: SUPPLIER.name })
    .getByRole("button", { name: /select supplier/i })
    .click();

  await expect(page).toHaveURL(/\/rfq\/\d+\/order\/\d+$/);
  await expect(page.getByText(/Order #\d+ confirmed/i)).toBeVisible();
  const orderId = Number(page.url().match(/order\/(\d+)$/)?.[1]);
  expect(orderId).toBeTruthy();

  // Transport only opens once the supplier accepts — prove that gate, then
  // accept via the supplier's OTP session (DEMO_AUTH returns the code).
  const blocked = await fetch(`${API}/api/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ order_id: orderId, transport_partner_id: 1, distance_km: 10 }),
  });
  expect(blocked.status).toBe(409);

  const supCode = await requestDevOtp(SUPPLIER_PHONE);
  const supVerify = await fetch(`${API}/api/auth/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone: SUPPLIER_PHONE, code: supCode }),
  });
  const { token: supplierToken } = (await supVerify.json()) as { token: string };
  const accepted = await fetch(`${API}/api/orders/${orderId}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Session-Token": supplierToken },
  });
  expect(accepted.ok).toBeTruthy();

  // Reload: the buyer page now shows Accepted and offers the booking form.
  await page.reload();
  await expect(page.getByText(/Accepted/).first()).toBeVisible();

  // Booking screen offers only verified fleet. Select this run's carrier
  // explicitly — earlier test runs leave verified carriers behind, and the page
  // pre-selects the first one alphabetically.
  const partnerOption = page.getByRole("button").filter({ hasText: TRANSPORT.name });
  await expect(partnerOption).toBeVisible();
  await partnerOption.click();
  await expect(partnerOption).toHaveAttribute("aria-pressed", "true");

  await page.getByLabel("Pickup address").fill("Delhi Road, Meerut");
  await page.getByLabel("Drop address").fill("Baghpat Road, Meerut");
  await page.getByLabel("Distance").fill("10");

  const fareLine = page.getByText("Transport fare (paid to partner)");
  await expect(fareLine).toBeVisible();
  await expect(page.getByText(/StarAct commission \(10% of transport fee\)/)).toBeVisible();

  await page.getByRole("button", { name: /confirm transport booking/i }).click();
  await expect(page.getByText(/now in transit/i)).toBeVisible();
  await expect(page.getByText(/Order is now in transit|is now in transit with the booked partner/i).first()).toBeVisible();
});

/* ------------------------------------------------------------------------- */
/*  6. Workspaces (OTP-gated)                                                */
/* ------------------------------------------------------------------------- */

/**
 * Request an OTP via the API and return the dev-mode code (DEMO_AUTH=true
 * returns it in the response). The suite runs against a dev backend.
 */
async function requestDevOtp(phone: string): Promise<string> {
  const res = await fetch(`${API}/api/auth/request-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone }),
  });
  if (!res.ok) throw new Error(`request-otp → ${res.status} ${await res.text()}`);
  const body = (await res.json()) as { demo_code?: string };
  if (!body.demo_code) throw new Error("DEMO_AUTH must be true in the E2E environment");
  return body.demo_code;
}

/** Drive the OTP gate in the UI: phone → dev code → signed in. */
async function signInThroughGate(page: import("@playwright/test").Page, phone: string, url: string = "/supplier") {
  await page.goto(url);
  await page.getByLabel("Registered phone number").fill(phone);

  const resPromise = page.waitForResponse(res => res.url().includes('/api/auth/request-otp') && res.request().method() === 'POST');
  await page.getByRole("button", { name: /send code/i }).click();
  const res = await resPromise;
  if (!res.ok()) throw new Error(`request-otp → ${res.status()} ${await res.text()}`);
  const body = await res.json() as { demo_code?: string };
  if (!body.demo_code) throw new Error("DEMO_AUTH must be true in the E2E environment");
  const code = body.demo_code;

  await page.getByLabel("One-time code").fill(code);
  await page.getByRole("button", { name: /verify and continue/i }).click();
  await expect(page.getByText(/signed in as/i)).toBeVisible();
}

test("supplier workspace requires an OTP and shows the listing and won orders", async ({
  page,
}) => {
  await page.goto("/supplier");

  // The gate must appear before any workspace data.
  await expect(page.getByText(/registered phone number/i)).toBeVisible();
  await signInThroughGate(page, SUPPLIER_PHONE);

  await expect(page.getByText(SUPPLIER.name)).toBeVisible();
  await expect(page.getByText("Verified").first()).toBeVisible();

  await page.getByRole("tab", { name: /Orders/ }).click();
  await expect(page.getByText(/Order #\d+ · E2E Buyer/)).toBeVisible();

  // The order was accepted and booked in the flow test — it arrives in
  // transit, and the supplier completes the lifecycle by marking delivered.
  await expect(page.getByText(/In transit/).first()).toBeVisible();
  await page.getByRole("button", { name: /mark delivered/i }).click();
  await expect(page.getByText(/Delivered/).first()).toBeVisible();
});

test("transport workspace requires an OTP and shows the vehicle and bookings", async ({
  page,
}) => {
  await signInThroughGate(page, TRANSPORT_PHONE, "/transport");

  await expect(page.getByText(TRANSPORT.name)).toBeVisible();
  await expect(page.getByText(/₹22\/km/)).toBeVisible();

  await page.getByRole("tab", { name: /Bookings/ }).click();
  await expect(page.getByText(/Booking #\d+ · Order #\d+/)).toBeVisible();
  await expect(page.getByText(/1 booking/)).toBeVisible();
});

test("unknown phone yields an empty workspace, not an error page", async ({ page }) => {
  const phone = `900000${String(Date.now()).slice(-4)}`;
  await signInThroughGate(page, phone);
  await expect(page.getByText(/No listings found for this number/i)).toBeVisible();
});
