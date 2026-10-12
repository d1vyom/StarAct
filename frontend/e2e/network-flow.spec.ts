import {randomUUID} from 'node:crypto';
import type {Page} from '@playwright/test';
import {test,expect,API,ADMIN_TOKEN} from './fixtures';
import {account,cleanupAccounts,login,mutation,read,noBrowserSecrets} from './auth-support';
test.use({trace:'off',screenshot:'off',video:'off',actionTimeout:10000});
test.afterEach(async()=>cleanupAccounts());

async function business(page:Page,name:string){
 await page.goto('/register');await page.getByLabel('Business name').fill(name);await page.getByRole('textbox',{name:'Contact mobile'}).fill('9876543210');
 await page.getByLabel(/^Category/).selectOption('general');await page.getByLabel(/^Locality/).fill('Shastri Nagar');await page.getByLabel('Products and services').fill('Local wholesale materials and business supplies');
 await page.getByRole('button',{name:'Submit for review'}).click();await expect(page.getByText('Your business is pending review.',{exact:true})).toBeVisible();
 const owned=await read(page,'/api/backend/workspace/businesses');return owned.data.items.find((b:{name:string})=>b.name===name);
}
async function verify(kind:string,id:number,verified=true){
 const response=await fetch(`${API}/api/admin/${kind}/${id}/verify`,{method:'POST',headers:{'X-Admin-Token':ADMIN_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({verified,reason:'Isolated release rehearsal verification'})});expect(response.status).toBe(200);
}

test('real three-account trade, private negotiation and transporter delivery',async({page,browser,context},info)=>{
 test.setTimeout(150000);
 if(info.project.name.includes('dark'))await page.addInitScript(()=>localStorage.setItem('theme','dark'));
 const seller=await account(),buyer=await account(),driver=await account();
 const buyerContext=await browser.newContext({...info.project.use,storageState:undefined});const driverContext=await browser.newContext({...info.project.use,storageState:undefined});
 if(info.project.name.includes('dark'))for(const other of [buyerContext,driverContext])await other.addInitScript(()=>localStorage.setItem('theme','dark'));
 const bp=await buyerContext.newPage(),dp=await driverContext.newPage();
 try{
  await login(page,seller);await login(bp,buyer);await login(dp,driver);
  if(info.project.name.includes('dark'))for(const view of [page,bp,dp])await expect(view.locator('html')).toHaveClass(/dark/);
  expect((await read(page,'/api/backend/workspace/businesses')).data.items).toEqual([]);
  const sid=randomUUID().slice(0,8);const sb=await business(page,`Seller ${sid}`);const bb=await business(bp,`Buyer ${sid}`);
  expect(sb.verification_state).toBe('unverified');await verify('businesses',sb.id);await verify('businesses',bb.id);
  const extra=await mutation(page,'/api/backend/businesses',{name:`Second branch ${sid}`,type:'both',category:'general',locality:'Meerut',city:'Meerut',phone:'9876543211'});expect(extra.status).toBe(200);expect((await read(page,'/api/backend/workspace/businesses')).data.total).toBe(2);
  await dp.goto('/register');await dp.getByRole('button',{name:'Transport provider',exact:true}).click();await dp.getByLabel('Provider name').fill(`Tempo ${sid}`);await dp.getByLabel('Contact mobile').fill('9876543212');await dp.getByRole('button',{name:'Submit for review'}).click();await expect(dp.getByText('Your vehicle is pending review.',{exact:true})).toBeVisible();
  const vehicle=(await read(dp,'/api/backend/workspace/vehicles')).data.items[0];await verify('transport-partners',vehicle.id);
  await page.goto('/marketplace/new');await page.getByLabel('Your business',{exact:true}).selectOption(String(sb.id));await page.getByLabel('Post kind').selectOption('supply');
  await page.getByLabel('Title',{exact:true}).fill(`Wholesale materials ${sid}`);await page.getByLabel('Description',{exact:true}).fill('Business supplies available locally. '.repeat(25));await page.getByLabel('Quantity',{exact:true}).fill('20');await page.getByLabel('Unit',{exact:true}).fill('cartons');await page.getByLabel('Visibility').selectOption('public');await page.getByRole('button',{name:'Save post',exact:true}).click();await expect(page).toHaveURL(/\/marketplace\/\d+$/);const postId=Number(page.url().split('/').pop());
  const demand=await mutation(bp,'/api/backend/posts',{business_id:bb.id,kind:'demand',title:'Local materials required',description:'Need local wholesale materials and business supplies',quantity:'20',unit:'cartons',category:'general',visibility:'private',locality:'Shastri Nagar'});expect(demand.status).toBe(200);
  await expect.poll(async()=>(await read(bp,`/api/backend/posts/${demand.data.id}`)).data.status).toBe('matched');expect((await read(page,`/api/backend/posts/${demand.data.id}`)).status).toBe(404);
  await bp.goto(`/marketplace/${postId}`);await bp.getByRole('button',{name:'Start private inquiry',exact:true}).click();await expect(bp).toHaveURL(/\/inquiries\/\d+$/);const inquiryId=Number(bp.url().split('/').pop());
  await bp.getByLabel('Your message').fill('Please confirm twenty cartons for local collection.');await bp.getByLabel('Proposed total amount').fill('1234.50');await bp.getByLabel('Proposed quantity').fill('20 cartons');await bp.getByRole('button',{name:'Send message',exact:true}).click();await expect(bp.getByText('Please confirm twenty cartons for local collection.',{exact:true})).toBeVisible();
  await page.goto(`/inquiries/${inquiryId}`);await expect(page.getByText('Please confirm twenty cartons for local collection.',{exact:true})).toBeVisible();expect((await read(dp,`/api/backend/inquiries/${inquiryId}`)).status).toBe(404);
  await bp.getByLabel('Agreed quantity').fill('20 cartons');await bp.getByLabel('Agreed goods total').fill('1234.50');await bp.getByLabel('Agreed details').fill('Collection after acceptance');await bp.getByRole('button',{name:'Confirm trade',exact:true}).click();await expect(bp).toHaveURL(/\/orders\/\d+$/);const orderId=Number(bp.url().split('/').pop());
  expect((await mutation(bp,`/api/backend/orders/${orderId}/accept`)).status).toBe(403);await page.goto(`/orders/${orderId}`);await page.getByRole('button',{name:'Accept order',exact:true}).click();await expect(page.getByText('Order status: accepted',{exact:true})).toBeVisible();
  await bp.reload();await bp.getByLabel('Choose a vehicle').selectOption(String(vehicle.id));await bp.getByLabel('Pickup address').fill('Private supplier collection location');await bp.getByLabel('Delivery address').fill('Private buyer delivery location');await bp.getByLabel('Estimated distance').fill('2.50');await bp.getByRole('button',{name:'Get fare estimate'}).click();await expect(bp.getByText('Transport estimate: ₹55',{exact:true})).toBeVisible();await bp.getByRole('button',{name:'Request delivery',exact:true}).click();await expect(bp.getByText(/Delivery request #\d+: requested/)).toBeVisible();
  const job=(await read(bp,`/api/backend/orders/${orderId}`)).data.booking;expect(job.fare).toBe('55.00');expect(job.commission).toBe('5.50');expect((await read(dp,`/api/backend/orders/${orderId}`)).status).toBe(404);
  await dp.goto('/transport');await dp.getByRole('button',{name:'Decline job',exact:true}).click();await expect(dp.getByText('Job status: declined',{exact:true})).toBeVisible();
  const payload={order_id:orderId,transport_partner_id:vehicle.id,distance_km:'2.50',pickup_address:'Private supplier collection location',drop_address:'Private buyer delivery location'};
  const retry=await mutation(bp,'/api/backend/bookings',payload);expect(retry.status).toBe(200);expect((await mutation(bp,`/api/backend/bookings/${retry.data.id}/cancel`)).status).toBe(200);
  const final=await mutation(bp,'/api/backend/bookings',payload);expect(final.status).toBe(200);await dp.reload();await dp.getByRole('button',{name:'Accept job',exact:true}).click();await expect(dp.getByText('Job status: accepted',{exact:true})).toBeVisible();await dp.getByRole('button',{name:'Record pickup',exact:true}).click();await expect(dp.getByText('Job status: picked_up',{exact:true})).toBeVisible();
  expect((await mutation(bp,`/api/backend/orders/${orderId}/cancel`)).status).toBe(409);await verify('transport-partners',vehicle.id,false);await dp.getByRole('button',{name:'Mark delivered',exact:true}).click();await expect(dp.getByText('Job status: delivered',{exact:true})).toBeVisible();
  await bp.reload();await expect(bp.getByText('Order status: delivered',{exact:true})).toBeVisible();await noBrowserSecrets(context,page);expect(await bp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  // Product-only capture without credential fields; traces remain disabled.
  await bp.evaluate(()=>scrollTo(0,0));
  await bp.screenshot({path:info.outputPath('delivered-trade.png'),fullPage:true,animations:'disabled'});
 }finally{await buyerContext.close();await driverContext.close();}
});
