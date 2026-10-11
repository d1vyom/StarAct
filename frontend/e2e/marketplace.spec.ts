import { test, expect } from './fixtures';
test.beforeEach(async ({ page }, info) => { if (info.project.name.includes('dark')) await page.addInitScript(() => localStorage.setItem('theme','dark')); });
test('empty marketplace offers supply and demand filters without invented listings', async ({ page }) => {
  await page.goto('/marketplace?kind=supply');
  await expect(page.getByRole('heading', {name:'A local market. A wider possibility.'})).toBeVisible({timeout:5000});
  await expect(page.getByLabel('Post kind')).toHaveValue('supply');
  await expect(page.getByText('No open posts yet.')).toBeVisible();
  await expect(page.getByRole('link', {name:'Post supply or demand',exact:true})).toBeVisible();
});
test('controlled post form sends owned business and meaningful quantity', async ({ page }) => {
  await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:'11111111-1111-4111-8111-111111111111'},configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/api/backend/workspace/businesses',r=>r.fulfill({json:{items:[{id:12,name:'Local wholesale',type:'both',verification_state:'verified',locality:'Shastri Nagar'}],total:1,page:1,page_size:20}}));
  await page.route('**/api/backend/categories',r=>r.fulfill({json:[{key:'general',label:'Other'}]}));
  let submitted: Record<string,unknown>={};
  await page.route('**/api/backend/posts',r=>{submitted=r.request().postDataJSON();return r.fulfill({json:{id:22,...submitted}});});
  await page.goto('/marketplace/new');
  await page.getByLabel('Title').fill('Local wholesale stock available');
  await page.getByLabel('Description').fill('Fresh wholesale stock available across Meerut');
  await page.getByLabel('Quantity', {exact:true}).fill('100');
  await page.getByLabel('Unit', {exact:true}).fill('kg');
  await page.getByRole('button',{name:'Save post',exact:true}).click();
  await expect(page).toHaveURL(/marketplace\/22$/);
  expect(submitted.business_id).toBe(12); expect(submitted).not.toHaveProperty('owner_id');
});
