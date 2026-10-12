import { test,expect } from './fixtures';
test.use({actionTimeout:10000});
 test.afterEach(async({page},info)=>{if(info.status==='passed'){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath('review.png'),fullPage:true,animations:'disabled'});}});
test.beforeEach(async({page},info)=>{if(info.project.name.includes('dark'))await page.addInitScript(()=>localStorage.setItem('theme','dark'));await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:'11111111-1111-4111-8111-111111111111'},configured:true,csrfToken:'a'.repeat(64)}}));});
test('controlled supplier order actions and old link compatibility',async({page})=>{
  const order={id:4,rfq_id:7,supplier_id:2,buyer_name:'Local buyer',supplier_name:'Local seller',rfq_summary:'Agreed wholesale supplies',status:'confirmed',agreed_amount:'123.40',agreed_quantity:'20 boxes',agreed_details:'Collection tomorrow',created_at:'2026-10-12T10:00:00Z',booking:null,permitted_actions:['accept','decline']};
  await page.route('**/api/backend/orders/4',r=>r.fulfill({json:order}));
  await page.route('**/api/backend/orders/4/accept',r=>{order.status='accepted';order.permitted_actions=['decline'];return r.fulfill({json:order});});
  await page.route('**/api/backend/orders/4/decline',r=>{order.status='declined';order.permitted_actions=[];return r.fulfill({json:order});});
  await page.goto('/rfq/7/order/4');
  await expect(page).toHaveURL(/\/orders\/4$/,{timeout:4000});
  await expect(page.getByRole('heading',{name:'Order #4',exact:true})).toBeVisible({timeout:4000});
  await expect(page.getByRole('button',{name:'Cancel order',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Accept order',exact:true}).click();
  await expect(page.getByText('Order status: accepted',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Decline order',exact:true}).click();
  await expect(page.getByText('Order status: declined',{exact:true})).toBeVisible();
});
test('controlled buyer cancellation and recoverable conflict',async({page})=>{
  const order={id:4,rfq_id:7,supplier_id:2,buyer_name:'Local buyer',supplier_name:'Local seller',rfq_summary:'Business supplies',status:'confirmed',agreed_quantity:'20 boxes',created_at:'2026-10-12T10:00:00Z',booking:null,permitted_actions:['cancel']};
  await page.route('**/api/backend/orders/4',r=>r.fulfill({json:order}));let attempts=0;
  await page.route('**/api/backend/orders/4/cancel',r=>{if(attempts++===0)return r.fulfill({status:409,json:{detail:'Order changed. Refresh to continue.'}});order.status='cancelled';order.permitted_actions=[];return r.fulfill({json:order});});
  await page.goto('/orders/4');
  await expect(page.getByRole('heading',{name:'Order #4',exact:true})).toBeVisible({timeout:4000});
  await page.getByRole('button',{name:'Cancel order',exact:true}).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Refresh');
  await page.getByRole('button',{name:'Refresh order',exact:true}).click();
  await page.getByRole('button',{name:'Cancel order',exact:true}).click();
  await expect(page.getByText('Order status: cancelled',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('order progress labels and timestamps remain readable in both themes',async({page})=>{
  await page.route('**/api/backend/orders/4',r=>r.fulfill({json:{id:4,buyer_name:'Buyer',supplier_name:'Supplier',rfq_summary:'Private agreed supplies',status:'delivered',created_at:'2026-10-12T10:00:00Z',accepted_at:'2026-10-12T10:01:00Z',delivered_at:'2026-10-12T10:03:00Z',booking:null,permitted_actions:[]}}));
  await page.goto('/orders/4');
  const progress=page.getByRole('list',{name:'Order progress'});await expect(progress).toBeVisible();
  const ratios=await progress.locator('p').evaluateAll(elements=>elements.map(el=>{
    const luminance=(color:string)=>{
      const c=(color.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
      return c[0]*.2126+c[1]*.7152+c[2]*.0722;
    };
    const foreground=luminance(getComputedStyle(el).color),background=luminance(getComputedStyle(el.closest('li')!).backgroundColor);
    return (Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05);
  }));
  for(const ratio of ratios)expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test('legacy delivery timestamps stay unknown and long private terms reflow',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.route('**/api/backend/orders/4',r=>r.fulfill({json:{id:4,buyer_name:'Buyer'.repeat(35),supplier_name:'Supplier'.repeat(35),rfq_summary:'Private supplies',agreed_quantity:'cartons'.repeat(25),agreed_details:'Details'.repeat(100),agreed_amount:'123.40',status:'in_transit',created_at:'2026-10-12T10:00:00Z',accepted_at:null,delivered_at:null,booking:{id:5,status:'picked_up',partner_name:'Local tempo',fare:'55.00',created_at:'2026-10-12T10:00:00Z',accepted_at:null,picked_up_at:null,delivered_at:null,permitted_actions:[]},permitted_actions:[],can_request_transport:false}}));
 await page.goto('/orders/4');
 const progress=page.getByRole('list',{name:'Delivery progress'});await expect(progress).toBeVisible();
 await expect(progress.getByText('Not recorded')).toHaveCount(2);
 await expect(progress.getByText('Awaiting this step')).toHaveCount(1);
 await expect(page.getByRole('button',{name:/Record pickup|Mark delivered|Request delivery|Accept order/})).toHaveCount(0);
 const overflow=await page.locator('main *').evaluateAll(elements=>elements.filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>`${el.tagName}.${el.className}`));
 expect(overflow).toEqual([]);
});
test('controlled inquiry agreement confirms a trade without payment',async({page})=>{
  const thread={id:9,post_id:7,post_kind:'supply',title:'Wholesale supplies available',post_business_id:1,responding_business_id:2,post_business_name:'Local seller',responding_business_name:'Local buyer',your_business_id:2};
  await page.route('**/api/backend/inquiries/9',r=>r.fulfill({json:thread}));
  await page.route('**/api/backend/inquiries/9/messages*',r=>r.fulfill({json:{items:[],total:0,page:1,page_size:20}}));
  let terms:Record<string,unknown>={};
  const order={id:4,rfq_id:7,supplier_id:1,buyer_name:'Local buyer',supplier_name:'Local seller',rfq_summary:'Wholesale supplies',status:'confirmed',created_at:'2026-10-12T10:00:00Z',booking:null,permitted_actions:['cancel']};
  await page.route('**/api/backend/inquiries/9/orders',r=>{if(r.request().method()==='GET')return r.fulfill({json:[]});terms=r.request().postDataJSON();return r.fulfill({json:{...order,...terms}});});
  await page.route('**/api/backend/orders/4',r=>r.fulfill({json:{...order,...terms}}));
  await page.goto('/inquiries/9');
  await page.getByLabel('Agreed quantity').fill('Twenty cartons');
  await page.getByLabel('Agreed goods total').fill('123.40');
  await page.getByLabel('Agreed details').fill('Pickup tomorrow from the supplier');
  await page.getByRole('button',{name:'Confirm trade',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Order #4',exact:true})).toBeVisible();
  expect(terms.agreed_amount).toBe('123.40');expect(terms).not.toHaveProperty('buyer_id');
});
