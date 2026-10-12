import {test,expect} from './fixtures';
test.use({actionTimeout:10000});
test.afterEach(async({page},info)=>{if(info.status==='passed'){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath('workspace.png'),fullPage:true,animations:'disabled'});}});
test('controlled workspace refreshes counts, preserves order filter and signs out',async({page})=>{
  let signedIn=true;let count=1;
  await page.route('**/api/session*',r=>r.fulfill({json:{user:signedIn?{id:'11111111-1111-4111-8111-111111111111'}:null,configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/api/backend/workspace/overview',r=>r.fulfill({json:{businesses:count,posts:0,inquiries:0,buy_orders:0,sell_orders:0,jobs:0,vehicles:0,pending_businesses:count,pending_vehicles:0}}));
  await page.route('**/api/backend/workspace/orders?*',r=>{expect(['all','sell']).toContain(new URL(r.request().url()).searchParams.get('role'));return r.fulfill({json:{items:[],total:0,page:1,page_size:20}});});
  await page.route('**/auth/sign-out',r=>{signedIn=false;return r.fulfill({json:{ok:true}});});
  await page.goto('/workspace');
  await expect(page.getByRole('heading',{name:'Keep your business moving.'})).toBeVisible();
  await expect(page.getByText('1 business awaiting review')).toBeVisible();count=2;
  await page.getByRole('button',{name:'Refresh workspace'}).click();
  await expect(page.getByText('2 businesses awaiting review')).toBeVisible();await page.screenshot({path:test.info().outputPath('overview.png'),fullPage:true,animations:'disabled'});
  await page.getByRole('link',{name:'Orders',exact:true}).click();
  await page.getByLabel('Order role').selectOption('sell');await expect(page).toHaveURL(/role=sell/);await page.reload();
  await expect(page.getByLabel('Order role')).toHaveValue('sell');
  await expect(page.getByText('No orders in this view.')).toBeVisible();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(/sign-in/);
});

test('business ledger shows real recent orders and listings with recorded delivery progress',async({page},info)=>{
  const runtimeErrors:string[]=[];page.on('pageerror',e=>runtimeErrors.push(e.message));
  if(info.project.name==='desktop')await page.setViewportSize({width:1191,height:855});
  const timestamp='2026-10-12T10:00:00Z';
  await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:'11111111-1111-4111-8111-111111111111'},configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/api/backend/workspace/overview',r=>r.fulfill({json:{businesses:1,posts:1,inquiries:1,buy_orders:1,sell_orders:0,jobs:0,vehicles:0,pending_businesses:0,pending_vehicles:0}}));
  await page.route('**/api/backend/workspace/orders?*',r=>r.fulfill({json:{items:[{id:4,buyer_name:'Meerut buyer',supplier_name:'Local supplier',rfq_summary:'Industrial supplies for collection',status:'in_transit',created_at:timestamp,booking:{id:5,status:'picked_up',created_at:timestamp,accepted_at:timestamp,picked_up_at:timestamp,delivered_at:null},permitted_actions:[]}],total:1,page:1,page_size:3}}));
  await page.route('**/api/backend/workspace/posts?*',r=>r.fulfill({json:{items:[{id:8,title:'Local industrial supplies',kind:'supply',visibility:'public',post_state:'open'}],total:1,page:1,page_size:3}}));
  await page.goto('/workspace');
  const nav=page.getByRole('navigation',{name:'Workspace',exact:true});
  for(const name of ['Overview','Businesses','Listings','Messages','Orders','Vehicles & jobs'])await expect(nav.getByRole('link',{name,exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Current order',exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'Local industrial supplies',exact:true})).toBeVisible();
  const progress=page.getByRole('list',{name:'Delivery progress'});
  await expect(progress.getByText('Picked up',{exact:true})).toBeVisible();
  await expect(progress.getByText('Awaiting this step')).toHaveCount(1);
  if(info.project.name==='desktop'){
    const supplier=await page.getByRole('link',{name:/Need a supplier/}).boundingBox();
    expect(supplier!.y+supplier!.height).toBeLessThanOrEqual(855);
    expect((await page.getByRole('link',{name:'Local industrial supplies',exact:true}).locator('xpath=ancestor::li').boundingBox())!.height).toBeLessThanOrEqual(88);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.evaluate(()=>document.fonts.ready);
  expect(runtimeErrors).toEqual([]);
  await page.screenshot({path:info.outputPath('business-ledger.png'),fullPage:false,animations:'disabled'});
});
test('controlled empty account has setup actions and old supplier link reaches orders',async({page})=>{
  await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:'11111111-1111-4111-8111-111111111111'},configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/api/backend/workspace/overview',r=>r.fulfill({json:{businesses:0,posts:0,inquiries:0,buy_orders:0,sell_orders:0,jobs:0,vehicles:0,pending_businesses:0,pending_vehicles:0}}));
  await page.route('**/api/backend/workspace/orders?*',r=>r.fulfill({json:{items:[],total:0,page:1,page_size:20}}));
  await page.goto('/workspace');await expect(page.getByRole('link',{name:'Add your first business'})).toBeVisible();
  await page.goto('/supplier');await expect(page).toHaveURL(/workspace\?tab=orders/);await expect(page.getByText('No orders in this view.')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('controlled profile shows its current public supply and demand',async({page})=>{
 const business={id:4,name:'Meerut services',type:'both',category:'services',verification_state:'verified',locality:'Shastri Nagar',city:'Meerut',description:'Local business services',phone:null};
 await page.route('**/api/backend/businesses/4',r=>r.fulfill({json:business}));
 await page.route('**/api/backend/posts?*',r=>{expect(new URL(r.request().url()).searchParams.get('business_id')).toBe('4');return r.fulfill({json:{items:[{id:8,title:'Professional print services',kind:'supply',description:'Print services',post_state:'open',visibility:'public',category:'services',locality:'Shastri Nagar',quantity:'100',unit:'pages',business}],total:1,page:1,page_size:20}});});
 await page.goto('/businesses/4');await expect(page.getByRole('link',{name:'Professional print services',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('controlled owners can update vehicle details without changing identity',async({page})=>{
 const vehicle={id:3,name:'Local tempo',phone:'9876543210',vehicle_type:'tempo',verified:true,available:true,base_fare_per_km:'22.00',owner_id:'11111111-1111-4111-8111-111111111111',service_area:'Meerut'};
 await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:vehicle.owner_id},configured:true,csrfToken:'a'.repeat(64)}}));
 await page.route('**/api/backend/workspace/businesses?*',r=>r.fulfill({json:{items:[],total:0,page:1,page_size:20}}));
 await page.route('**/api/backend/workspace/vehicles?*',r=>r.fulfill({json:{items:[vehicle],total:1,page:1,page_size:20}}));
 await page.route('**/api/backend/transport-partners/3',r=>{const body=r.request().postDataJSON();expect(body).not.toHaveProperty('owner_id');Object.assign(vehicle,body,{verified:false});return r.fulfill({json:vehicle});});
 await page.goto('/workspace?tab=businesses');await page.getByRole('button',{name:'Edit vehicle details'}).click();
 await page.getByLabel('Provider name').fill('Updated local tempo');await page.getByRole('button',{name:'Save vehicle details'}).click();
 await expect(page.getByRole('heading',{name:'Updated local tempo · tempo'})).toBeVisible();
 await expect(page.getByText('Awaiting review',{exact:true})).toBeVisible();
});
