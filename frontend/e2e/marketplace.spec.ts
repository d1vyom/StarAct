import { test, expect } from './fixtures';
test('search bar stays below the banner at mobile tablet and desktop widths',async({page})=>{
  await page.goto('/marketplace');
  const heading=page.getByRole('heading',{name:'Find your next business connection.'});
  await expect(heading).toBeVisible();
  await page.evaluate(()=>document.fonts.ready.then(()=>{}));
  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    const bannerBottom=await heading.evaluate(el=>el.closest('section')!.getBoundingClientRect().bottom);
    const searchTop=await page.getByRole('search',{name:'Marketplace search'}).evaluate(el=>el.parentElement!.getBoundingClientRect().top);
    expect(searchTop-bannerBottom,`banner/search gap at ${width}px`).toBeGreaterThanOrEqual(16);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('empty marketplace offers supply and demand filters without invented listings', async ({ page }) => {
  await page.goto('/marketplace?kind=supply');
  await expect(page.getByRole('heading', {name:'Find your next business connection.'})).toBeVisible({timeout:5000});
  await expect(page.getByRole('navigation',{name:'Listing kind'}).getByRole('link',{name:'Supply',exact:true})).toHaveAttribute('aria-current','page');
  await expect(page.getByText('No open posts yet.')).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', {name:'Post a requirement',exact:true})).toHaveAttribute('href','/marketplace/new?kind=demand');
});

test('public listings reflow long terms and omit missing prices and private identity',async({page})=>{
  const business={id:2,name:'MeerutBusiness'.repeat(12),category:'general',verification_state:'verified',phone:null,owner_id:'private-owner-identity',address:'private-precise-location'};
  await page.route('**/api/backend/categories',r=>r.fulfill({json:[]}));
  await page.route('**/api/backend/posts?*',r=>r.fulfill({json:{items:[{id:7,title:'IndustrialMaterials'.repeat(10),description:'Business description '.repeat(30),quantity:'1234567890'.repeat(8),unit:'units'.repeat(15),kind:'demand',category:'industrial_supplies',locality:null,post_state:'open',visibility:'public',business}],total:1,page:1,page_size:20}}));
  for(const width of [360,720,1440]){
    await page.setViewportSize({width,height:900});await page.goto('/marketplace?kind=all');
    await expect(page.getByText(business.name,{exact:true})).toBeVisible();
    await expect(page.getByText(/NaN|private-owner-identity|private-precise-location/)).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});

test('mobile search stacks accessibly and kind navigation preserves URL filters and history',async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/marketplace?kind=demand');
  await expect(page.getByLabel('Search listings')).toBeVisible();
  await expect(page.getByLabel('Category',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Locality',{exact:true})).toBeVisible();
  await page.getByLabel('Search listings').fill('paper');await page.getByRole('button',{name:'Search',exact:true}).click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('q')).toBe('paper');
  const kinds=page.getByRole('navigation',{name:'Listing kind'});
  await kinds.getByRole('link',{name:'Supply',exact:true}).click();
  await expect(kinds.getByRole('link',{name:'Supply',exact:true})).toHaveAttribute('aria-current','page');
  expect(new URL(page.url()).searchParams.get('q')).toBe('paper');
  await page.goBack();await expect(kinds.getByRole('link',{name:'Demand',exact:true})).toHaveAttribute('aria-current','page');
  await page.goForward();await expect(kinds.getByRole('link',{name:'Supply',exact:true})).toHaveAttribute('aria-current','page');
});

test('photo cards keep honest fallback pricing and responsive three two one columns',async({page},info)=>{
  const business={id:2,name:'Isolated verified business',category:'general',verification_state:'verified',phone:null,locality:'Meerut'};
  const base={kind:'supply',title:'Isolated supply listing',description:'Owner-provided description for an isolated interface check.',quantity:'10',unit:'pieces',category:'general',locality:'Meerut',post_state:'open',visibility:'public',business,indicative_price:null,photo:null};
  await page.route('**/api/backend/posts?*',r=>r.fulfill({json:{items:[{...base,id:7,photo:{version:'isolated',url:'/api/backend/posts/7/photo?v=isolated',width:48,height:36,alt:'Isolated owner photo'}},{...base,id:8},{...base,id:9,indicative_price:'0.00'}],total:3,page:1,page_size:20}}));
  await page.route('**/api/backend/posts/7/photo?*',r=>r.fulfill({status:404,json:{detail:'Photo not found'}}));
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:1000});await page.goto('/marketplace');
    const cards=page.getByRole('list',{name:'Marketplace listings'}).locator('li');await expect(cards).toHaveCount(3);
    await expect(page.getByText('No photo added',{exact:true})).toHaveCount(2);
    await expect(page.getByText('Photo unavailable',{exact:true})).toHaveCount(1);
    await expect(page.getByText('Price on request',{exact:true})).toHaveCount(2);
    await expect(page.getByText('₹0',{exact:false})).toBeVisible();
    const boxes=await cards.evaluateAll(items=>items.map(item=>{const r=item.getBoundingClientRect();return{x:r.x,y:r.y};}));
    if(width>=1024)expect(boxes[2].y).toBe(boxes[0].y);
    else if(width>=640){expect(boxes[1].y).toBe(boxes[0].y);expect(boxes[2].y).toBeGreaterThan(boxes[0].y);}
    else{expect(boxes[1].x).toBe(boxes[0].x);expect(boxes[1].y).toBeGreaterThan(boxes[0].y);}
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width===1440||width===390)await page.screenshot({path:info.outputPath(`marketplace-${width}.png`),fullPage:true,animations:'disabled'});
  }
  await page.setViewportSize({width:390,height:844});await page.goto('/marketplace');
  const cover=await page.getByRole('img',{name:'Isolated supply listing: Photo unavailable',exact:true}).boundingBox();
  const dock=await page.getByRole('navigation',{name:'Quick navigation',exact:true}).boundingBox();
  expect(cover!.y+cover!.height,'The first cover must be reachable above the phone navigation without scrolling').toBeLessThanOrEqual(dock!.y);
});

test('pagination and All posts preserve filters without leaking the UI all value to the API',async({page})=>{
  const queries:string[]=[];
  await page.route('**/api/backend/posts?*',r=>{const url=new URL(r.request().url());queries.push(url.search);return r.fulfill({json:{items:[{id:1,kind:'supply',title:'Isolated listing',description:'Isolated description',quantity:'1',unit:'piece',category:'general',visibility:'public',locality:'Meerut',post_state:'open',business:null,indicative_price:null,photo:null}],total:41,page:Number(url.searchParams.get('page')||1),page_size:20}});});
  await page.goto('/marketplace?kind=supply&q=paper&locality=Meerut');
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('page')).toBe('2');
  await page.getByRole('navigation',{name:'Listing kind'}).getByRole('link',{name:'All posts',exact:true}).click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('kind')).toBe('all');
  await expect.poll(()=>new URLSearchParams(queries.at(-1)).get('kind')).toBeNull();
  expect(new URL(page.url()).searchParams.get('q')).toBe('paper');expect(new URL(page.url()).searchParams.has('page')).toBe(false);
});

test('unavailable category choices preserve the selected filter on search',async({page})=>{
  await page.route('**/api/backend/categories',r=>r.fulfill({status:503,json:{detail:'Isolated category outage'}}));
  await page.goto('/marketplace?kind=supply&category=general');
  const category=page.getByLabel('Category',{exact:true});
  await expect(category).toHaveValue('general');
  await page.getByLabel('Search listings').fill('paper');await page.getByRole('button',{name:'Search',exact:true}).click();
  await expect.poll(()=>new URL(page.url()).searchParams.get('category')).toBe('general');
  await expect(category).toHaveValue('general');
});

test('category choice recovery does not reset an unsaved user selection',async({page})=>{
  let recovered=false;
  await page.route('**/api/backend/categories',r=>!recovered?r.fulfill({status:503,json:{detail:'Isolated category outage'}}):r.fulfill({json:[{key:'general',label:'Other'},{key:'construction',label:'Construction'}]}));
  await page.goto('/marketplace?kind=supply&category=general');
  const category=page.getByLabel('Category',{exact:true});
  await expect(page.getByRole('button',{name:'Retry category choices'})).toBeVisible();
  await category.selectOption('');
  recovered=true;
  await page.getByRole('button',{name:'Retry category choices'}).click();
  await expect(category.locator('option[value="construction"]')).toHaveCount(1);
  await expect(category).toHaveValue('');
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
