import { test, expect } from './fixtures';
test.use({trace:'off',screenshot:'off',video:'off'});

test.beforeEach(async ({ page }, info) => {
  if (info.project.name.includes('dark')) await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
});
test.afterEach(async ({ page }, info) => {
  await page.evaluate(() => window.scrollTo(0,0));
  if (info.status === 'passed' && !page.url().includes('/sign-in')) await page.screenshot({ path: info.outputPath('onboarding.png'), fullPage: true, animations: 'disabled' });
});
const session = { user: { id: '11111111-1111-4111-8111-111111111111', email: 'owner@example.test' }, configured: true, csrfToken: 'a'.repeat(64) };

test('mobile email registration and recovery reflow above a reduced keyboard viewport',async({page})=>{
  await page.route('**/api/session*',r=>r.fulfill({json:{...session,user:null}}));
  await page.setViewportSize({width:360,height:480});
  await page.goto('/register');
  await expect(page.getByRole('heading',{name:'Join your local network.'})).toBeVisible();
  await page.getByRole('button',{name:'Create account',exact:true}).click();
  await expect(page.getByLabel('Email address')).toBeFocused();
  expect(await page.getByLabel('Email address').evaluate((el:HTMLInputElement)=>el.validity.valueMissing)).toBe(true);
  const submit=page.getByRole('button',{name:'Create account',exact:true});await submit.focus();
  expect((await submit.boundingBox())!.y+(await submit.boundingBox())!.height).toBeLessThanOrEqual(480);
  await page.getByRole('button',{name:'Back to log in',exact:true}).click();
  await page.getByRole('button',{name:'Forgot password?',exact:true}).click();
  await expect(page.getByLabel(/^Password/)).toHaveCount(0);
  await page.getByRole('button',{name:'Send recovery link'}).focus();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('controlled email-only account validates, reveals password and confirms registration', async ({ page }) => {
  await page.route('**/api/session*', r => r.fulfill({ json: { ...session, user: null } }));
  await page.route('**/auth/sign-in', r => r.fulfill({ status: 400, json: { detail: 'Check your email, password and confirmation.' } }));
  await page.route('**/auth/sign-up', r => r.fulfill({ json: { ok: true, message: 'Check your email for the next step.' } }));
  await page.goto('/sign-in');
  await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
  await expect(page.getByRole('button', { name: /Google/i })).toHaveCount(0);
  await expect(page.getByRole('navigation',{name:'Quick navigation'})).toHaveCount(0);
  await expect(page.getByLabel(/^Password/)).toHaveAttribute('autocomplete','current-password');
  await page.getByRole('button',{name:'Show password',exact:true}).click();
  await expect(page.getByLabel(/^Password/)).toHaveAttribute('type','text');
  await page.getByRole('button',{name:'Hide password',exact:true}).click();
  await expect(page.getByLabel(/^Password/)).toHaveAttribute('type','password');
  await page.getByLabel('Email address').fill('owner@example.test');
  await page.getByLabel(/^Password/).fill('Local-test-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.locator('p[role="alert"]')).toContainText('confirmation');
  await page.getByRole('button', { name: 'Create an account', exact: true }).click();
  await expect(page.getByLabel(/^Password/)).toHaveAttribute('autocomplete','new-password');
  await expect(page.getByLabel(/^Password/)).toHaveValue('');
  await page.getByLabel(/^Password/).fill('Local-test-password');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Confirm your email');
});

test('controlled setup responses: both capabilities, private contact and pending review', async ({ page }) => {
  await page.route('**/api/session*', r => r.fulfill({ json: session }));
  await page.route('**/api/backend/categories', r => r.fulfill({ json: [{ key: 'food_wholesale', label: 'Food Wholesale' }] }));
  let submitted: Record<string, unknown> = {};
  await page.route('**/api/backend/businesses', r => { submitted = r.request().postDataJSON(); return r.fulfill({ json: { id: 9, ...submitted, verification_state: 'unverified' } }); });
  await page.goto('/register');
  await page.getByLabel('Business name').fill('Local food wholesale');
  await page.getByRole('textbox', { name: 'Contact mobile', exact: true }).fill('9876543210');
  await page.getByLabel(/^Category/).selectOption('food_wholesale');
  await page.getByLabel('Locality').fill('Shastri Nagar');
  await expect(page.getByLabel('Business activity')).toHaveValue('both');
  await page.getByRole('button', { name: 'Submit for review' }).click();
  await expect(page.getByRole('heading', { name: 'Your business is pending review.' })).toBeVisible();
  expect(submitted.publish_contact).toBe(false);
  expect(submitted).not.toHaveProperty('owner_id');
  expect(submitted.lat).toBeNull();
});

test('controlled public data: filters survive reload and long legacy names stay usable', async ({ page }) => {
  await page.route('**/api/backend/categories', r => r.fulfill({ json: [{ key: 'food_wholesale', label: 'Food Wholesale' }] }));
  await page.route('**/api/backend/businesses?*', r => r.fulfill({ json: { items: [{ id: 8, name: 'Meerut local business '.repeat(8), category: '__proto__', locality: 'Shastri Nagar', city: 'Meerut', description: 'Wholesale supplies', verification_state: 'verified', phone: null, lat: null, lng: null }], total: 1, page: 1, page_size: 20 } }));
  await page.goto('/directory?q=Meerut&category=food_wholesale&locality=Shastri+Nagar');
  await expect(page.getByLabel('Search businesses')).toHaveValue('Meerut', { timeout: 5000 });
  await expect(page.getByLabel('Locality')).toHaveValue('Shastri Nagar');
  await page.reload();
  await expect(page.getByLabel('Category')).toHaveValue('food_wholesale');
  await expect(page.getByText('Wholesale supplies')).toBeVisible();
  await expect(page.getByText(/\bkm away\b/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit business' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
