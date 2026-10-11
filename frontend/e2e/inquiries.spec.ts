import { test,expect } from './fixtures';
test.use({actionTimeout:10000});
 test.afterEach(async({page},info)=>{if(info.status==='passed'){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath('review.png'),fullPage:true,animations:'disabled'});}});
test.beforeEach(async({page},info)=>{if(info.project.name.includes('dark'))await page.addInitScript(()=>localStorage.setItem('theme','dark'));});
test('controlled inquiry opens from a listing, sends proposal and survives reload',async({page})=>{
  const business={id:2,name:'Local buyer',type:'both',category:'general',verification_state:'verified',locality:'Meerut'};
  await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:'11111111-1111-4111-8111-111111111111'},configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/api/backend/workspace/businesses',r=>r.fulfill({json:{items:[business],total:1,page:1,page_size:20}}));
  await page.route('**/api/backend/posts/7',r=>r.fulfill({json:{id:7,title:'Wholesale supplies available',kind:'supply',description:'Discuss wholesale availability locally.',quantity:'20',unit:'boxes',visibility:'public',post_state:'open',category:'general',locality:'Meerut',indicative_price:null,business:{...business,id:1,name:'Local seller'}}}));
  const thread={id:9,post_id:7,post_kind:'supply',title:'Wholesale supplies available',post_business_id:1,responding_business_id:2,post_business_name:'Local seller',responding_business_name:'Local buyer',your_business_id:2};
  await page.route('**/api/backend/inquiries',r=>r.fulfill({json:thread}));
  await page.route('**/api/backend/inquiries/9',r=>r.fulfill({json:thread}));
  await page.route('**/api/backend/inquiries/9/orders',r=>r.fulfill({json:[]}));
  const messages:Record<string,unknown>[]=[];
  await page.route('**/api/backend/inquiries/9/messages*',r=>{
    if(r.request().method()==='POST'){const body=r.request().postDataJSON();expect(body).not.toHaveProperty('author_business_id');messages.push({id:1,inquiry_id:9,author_business_id:2,created_at:'2026-10-12T10:00:00Z',proposed_quantity:'',...body});return r.fulfill({json:messages[0]});}
    return r.fulfill({json:{items:messages,total:messages.length,page:1,page_size:20}});
  });
  await page.goto('/marketplace/7');
  await page.getByRole('button',{name:'Start private inquiry',exact:true}).click();
  await expect(page).toHaveURL(/inquiries\/9$/);
  await page.getByLabel('Your message').fill('Please reserve twenty boxes for collection.');
  await page.getByLabel('Proposed total amount').fill('123.40');
  await page.getByRole('button',{name:'Send message',exact:true}).click();
  await expect(page.getByText('Please reserve twenty boxes for collection.',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByText('Please reserve twenty boxes for collection.',{exact:true})).toBeVisible();
  await expect(page.getByText('Proposed total:')).toContainText('123.4');
  const contrast=await page.getByText('Please reserve twenty boxes for collection.',{exact:true}).evaluate(el=>{
    const luminance=(color:string)=>{const v=(color.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(n=>{const c=n/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return v[0]*.2126+v[1]*.7152+v[2]*.0722;};
    const a=luminance(getComputedStyle(el).color),b=luminance(getComputedStyle(el.closest('li')!).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  });
  expect(contrast).toBeGreaterThanOrEqual(4.5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
