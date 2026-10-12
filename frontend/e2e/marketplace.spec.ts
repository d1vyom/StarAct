import { test, expect } from './fixtures';
test.beforeEach(async ({ page }, info) => { if (info.project.name.includes('dark')) await page.addInitScript(() => localStorage.setItem('theme','dark')); });
test('empty marketplace offers supply and demand filters without invented listings', async ({ page }) => {
  await page.goto('/marketplace?kind=supply');
  await expect(page.getByRole('heading', {name:'Supply, demand and opportunity.'})).toBeVisible({timeout:5000});
  await expect(page.getByLabel('Post kind')).toHaveValue('supply');
  await expect(page.getByText('No open posts yet.')).toBeVisible();
  await expect(page.getByRole('link', {name:'Post supply or demand',exact:true})).toBeVisible();
});

test('public listings reflow long terms and omit missing prices and private identity',async({page})=>{
  const business={id:2,name:'MeerutBusiness'.repeat(12),category:'general',verification_state:'verified',phone:null,owner_id:'private-owner-identity',address:'private-precise-location'};
  await page.route('**/api/backend/categories',r=>r.fulfill({json:[]}));
  await page.route('**/api/backend/posts?*',r=>r.fulfill({json:{items:[{id:7,title:'IndustrialMaterials'.repeat(10),description:'Business description '.repeat(30),quantity:'1234567890'.repeat(8),unit:'units'.repeat(15),kind:'demand',category:'industrial_supplies',locality:null,post_state:'open',visibility:'public',business}],total:1,page:1,page_size:20}}));
  for(const width of [360,720,1440]){
    await page.setViewportSize({width,height:900});await page.goto('/marketplace');
    await expect(page.getByText(business.name,{exact:true})).toBeVisible();
    await expect(page.getByText(/NaN|private-owner-identity|private-precise-location/)).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('mobile filters collapse accessibly and preserve the selected search in the URL',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/marketplace?kind=demand');
  const toggle=page.getByRole('button',{name:'Search and filters',exact:true});
  await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(page.getByLabel('Post kind')).toBeHidden();
  await toggle.click();await expect(page.getByLabel('Post kind')).toHaveValue('demand');
  await page.getByLabel('Search posts').fill('paper');await page.getByRole('button',{name:'Find opportunities'}).click();
  await expect(page).toHaveURL(/kind=demand.*q=paper/);
  await toggle.click();await page.setViewportSize({width:1440,height:900});
  await expect(page.getByLabel('Post kind')).toBeVisible();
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
