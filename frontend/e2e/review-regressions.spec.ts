import {test,expect} from './fixtures';
import type {Booking,Order,OwnedBusiness} from '../src/lib/api';

const timestamp='2026-10-12T10:00:00Z';
const owner='11111111-1111-4111-8111-111111111111';
const booking:Booking={id:5,order_id:4,partner_name:'Meerut tempo',vehicle_type:'tempo',pickup_address:'Supplier premises',drop_address:'Buyer premises',transport_partner_id:3,distance_km:'2.50',fare:'55.00',commission:'5.50',commission_rate:'0.10',permitted_actions:[],accepted_at:null,picked_up_at:null,delivered_at:null,status:'declined',created_at:timestamp};
const order:Order={id:4,rfq_id:7,supplier_id:2,buyer_id:1,source_supply_id:null,inquiry_id:null,agreed_amount:'123.40',agreed_quantity:'20 boxes',agreed_details:'Collection agreed privately',permitted_actions:[],can_request_transport:true,buyer_name:'Meerut buyer',supplier_name:'Meerut supplier',rfq_summary:'Agreed business supplies',status:'accepted',created_at:timestamp,accepted_at:timestamp,declined_at:null,delivered_at:null,cancelled_at:null,booking};

test.beforeEach(async({page})=>{
  await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:owner},configured:true,csrfToken:'a'.repeat(64)}}));
});

test('valid unbroken business names keep their Edit action inside the mobile viewport',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  const business:OwnedBusiness={id:4,name:'Maheshwari'.repeat(16),type:'both',category:'services',description:'Business services',locality:'Shastri Nagar',city:'Meerut',lat:null,lng:null,phone:'9876543210',verification_state:'verified',created_at:timestamp,address:'Business premises',source:'manual',gst_number:'',owner_id:owner,publish_contact:false};
  await page.route('**/api/backend/workspace/businesses?*',r=>r.fulfill({json:{items:[business],total:1,page:1,page_size:20}}));
  await page.route('**/api/backend/workspace/vehicles?*',r=>r.fulfill({json:{items:[],total:0,page:1,page_size:20}}));
  await page.goto('/workspace?tab=businesses');
  await expect(page.getByRole('heading',{name:business.name,exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  const edit=page.getByRole('button',{name:`Edit ${business.name}`,exact:true});
  const bounds=await edit.boundingBox();
  expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(360);
  await edit.click();
  await expect(page.getByLabel('Business name')).toHaveValue(business.name);
});

for(const status of ['declined','cancelled'] as const){
  test(`ended ${status} delivery requests do not promise future progress or hide rebooking`,async({page})=>{
    const ended={...order,booking:{...booking,status,accepted_at:status==='cancelled'?timestamp:null}};
    await page.route('**/api/backend/workspace/overview',r=>r.fulfill({json:{businesses:1,posts:0,inquiries:0,buy_orders:1,sell_orders:0,jobs:0,vehicles:0,pending_businesses:0,pending_vehicles:0}}));
    await page.route('**/api/backend/workspace/orders?*',r=>r.fulfill({json:{items:[ended],total:1,page:1,page_size:3}}));
    await page.route('**/api/backend/orders/4',r=>r.fulfill({json:ended}));
    await page.route('**/api/backend/transport-partners*',r=>r.fulfill({json:{items:[{id:3,name:'Meerut tempo',vehicle_type:'tempo',service_area:'Meerut',verified:true,available:true,base_fare_per_km:'22.00'}],total:1,page:1,page_size:20}}));
    await page.goto('/workspace');
    await expect(page.getByText(`Delivery request ${status}.`,{exact:true})).toBeVisible();
    const progress=page.getByRole('list',{name:'Delivery progress'});
    await expect(progress.getByText('Awaiting this step')).toHaveCount(0);
    await expect(progress.getByText('Not recorded')).toHaveCount(status==='cancelled'?2:3);
    await expect(progress.locator('time')).toHaveCount(status==='cancelled'?2:1);
    await page.getByRole('link',{name:'View order',exact:true}).click();
    await expect(page.getByText(`Delivery request #5: ${status}`,{exact:true})).toBeVisible();
    await expect(page.getByRole('list',{name:'Delivery progress'}).getByText('Awaiting this step')).toHaveCount(0);
    await expect(page.getByLabel('Pickup address')).toBeVisible();
    await expect(page.getByRole('button',{name:/Accept job|Record pickup|Mark delivered/})).toHaveCount(0);
  });
}

test('delivered legacy orders preserve unknown acceptance and pickup times',async({page})=>{
  await page.route('**/api/backend/orders/4',r=>r.fulfill({json:{...order,status:'delivered',accepted_at:null,delivered_at:timestamp,booking:null,can_request_transport:false}}));
  await page.goto('/orders/4');
  const progress=page.getByRole('list',{name:'Order progress'});
  await expect(progress).toBeVisible();
  await expect(progress.getByText('Awaiting this step')).toHaveCount(0);
  await expect(progress.getByText('Not recorded')).toHaveCount(2);
  await expect(progress.getByText('In transit',{exact:true}).locator('..').getByText('Not recorded',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/Accept order|Request delivery|Record pickup|Mark delivered/})).toHaveCount(0);
});

test('resizing an open mobile drawer releases desktop keyboard navigation',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:'Open menu',exact:true}).click();
  await expect(page.getByRole('navigation',{name:'Mobile',exact:true})).toBeVisible();
  await page.setViewportSize({width:1024,height:900});
  const logo=page.locator('header').getByRole('link',{name:'StarAct home',exact:true});
  await logo.focus();
  await page.keyboard.press('Shift+Tab');
  await expect(logo).not.toBeFocused();
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('button',{name:'Open menu',exact:true})).toHaveAttribute('aria-expanded','false');
  await expect(page.getByRole('navigation',{name:'Mobile',exact:true})).toHaveCount(0);
});
