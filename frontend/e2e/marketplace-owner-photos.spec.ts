import type {Page} from '@playwright/test';
import {test,expect} from './fixtures';

const owner='11111111-1111-4111-8111-111111111111';
const business={id:12,name:'Isolated owner business',type:'both',category:'general',description:'Isolated business',verification_state:'unverified',locality:'Meerut',city:'Meerut',phone:null,publish_contact:false,lat:null,lng:null};
const photo={version:'11111111-2222-4333-8444-555555555555',url:'/api/backend/posts/22/photo?v=11111111-2222-4333-8444-555555555555',width:48,height:36,alt:'Isolated uploaded listing photo'};
const stored={id:22,kind:'supply',title:'Isolated owner listing',description:'Owner-provided listing details for a controlled interface check.',quantity:'10',unit:'pieces',category:'general',visibility:'private',locality:'Meerut',post_state:'open',created_at:'2026-10-14T00:00:00Z',business,business_id:12,owner_id:owner,status:'draft',indicative_price:null,availability:'',photo:null};

async function setup(page:Page){
  await page.route('**/api/session*',r=>r.fulfill({json:{user:{id:owner,email:'isolated@example.test'},configured:true,csrfToken:'a'.repeat(64)}}));
  await page.route('**/api/backend/workspace/businesses',r=>r.fulfill({json:{items:[business],total:1,page:1,page_size:20}}));
  await page.route('**/api/backend/categories',r=>r.fulfill({json:[{key:'general',label:'Other'}]}));
  await page.route('**/api/backend/posts/22',r=>r.fulfill({json:stored}));
}
async function form(page:Page){
  await page.goto('/marketplace/new?kind=supply');
  await page.getByLabel('Title',{exact:true}).fill(stored.title);
  await page.getByLabel('Description',{exact:true}).fill(stored.description);
  await page.getByLabel('Quantity',{exact:true}).fill('10');await page.getByLabel('Unit',{exact:true}).fill('pieces');
}
async function pixels(page:Page){
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=48;c.height=36;c.getContext('2d')!.fillRect(0,0,48,36);return c.toDataURL('image/png').split(',')[1];});
  return {name:'owner.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
}

test('photo failure retains the saved listing and retry never creates a duplicate',async({page})=>{
  await setup(page);let creates=0;const uploaded:number[]=[];
  await page.route('**/api/backend/posts',r=>{creates++;return r.fulfill({json:{...stored,...r.request().postDataJSON()}});});
  await page.route('**/api/backend/posts/22/photo',r=>{
    uploaded.push(22);return uploaded.length===1?r.fulfill({status:503,json:{detail:'Isolated photo service interruption'}}):r.fulfill({json:{...stored,photo}});
  });
  await form(page);
  const input=page.getByLabel('Listing photo',{exact:false});await expect(input).toBeVisible({timeout:5000});
  await input.setInputFiles(await pixels(page));await expect(page.getByRole('img',{name:'Selected listing photo'})).toBeVisible();
  await page.getByRole('button',{name:'Save post',exact:true}).click();
  await expect(page.getByText('Your listing was saved, but its photo could not be uploaded.',{exact:true})).toBeVisible();
  await expect(page.getByLabel('Your business',{exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Retry photo',exact:true}).click();
  await expect(page).toHaveURL(/\/marketplace\/22$/);
  expect(creates).toBe(1);expect(uploaded).toEqual([22,22]);
});

for(const status of ['matching','matched']){
  test(`photo-only replacement preserves ${status} demand without text mutation`,async({page})=>{
    await setup(page);let patches=0,uploads=0;
    const demand={...stored,kind:'demand',status};
    await page.route('**/api/backend/posts/22/matches',r=>r.fulfill({json:[]}));
    await page.route('**/api/backend/posts/22',r=>{
      if(r.request().method()==='PATCH'){patches++;return r.fulfill({status:409,json:{detail:'Text mutation is not a photo update'}});}
      return r.fulfill({json:demand});
    });
    await page.route('**/api/backend/posts/22/photo',r=>{uploads++;return r.fulfill({json:{...demand,photo}});});
    await page.goto('/marketplace/22');await page.getByRole('button',{name:'Edit post',exact:true}).click();
    const input=page.getByLabel('Listing photo',{exact:false});await expect(input).toBeVisible();
    await input.setInputFiles(await pixels(page));await page.getByRole('button',{name:'Save post',exact:true}).click();
    await expect.poll(()=>uploads).toBe(1);expect(patches).toBe(0);
  });
}

test('combined text and photo edits retain the version displayed before text save',async({page})=>{
  await setup(page);let version='';
  const initial={...stored,photo};
  const newer={...photo,version:'22222222-2222-4333-8444-555555555555'};
  await page.route('**/api/backend/posts/22',r=>r.fulfill({json:r.request().method()==='PATCH'?{...initial,title:'Edited title',photo:newer}:initial}));
  await page.route('**/api/backend/posts/22/photo',r=>{
    version=r.request().headers()['if-match'];return r.fulfill({status:409,json:{detail:'The photo changed. Refresh this listing before trying again.'}});
  });
  await page.goto('/marketplace/22');await page.getByRole('button',{name:'Edit post',exact:true}).click();
  await page.getByLabel('Title',{exact:true}).fill('Edited title');
  await page.getByLabel('Listing photo (optional)',{exact:true}).setInputFiles(await pixels(page));
  await page.getByRole('button',{name:'Save post',exact:true}).click();
  await expect(page.getByRole('link',{name:'Open saved listing',exact:true})).toBeVisible();
  expect(version).toBe('"'+photo.version+'"');
  await expect(page.getByRole('button',{name:'Retry photo',exact:true})).toBeDisabled();
});

test('title-only edit sends no matching fields',async({page})=>{
  await setup(page);const patches:Record<string,unknown>[]=[];
  await page.route('**/api/backend/posts/22',r=>{
    if(r.request().method()==='PATCH'){patches.push(r.request().postDataJSON());return r.fulfill({json:{...stored,...patches.at(-1)}});}
    return r.fulfill({json:stored});
  });
  await page.goto('/marketplace/22');await page.getByRole('button',{name:'Edit post',exact:true}).click();
  await page.getByLabel('Title',{exact:true}).fill('Updated title only');await page.getByRole('button',{name:'Save post',exact:true}).click();
  await expect.poll(()=>patches.length).toBe(1);expect(patches[0]).toEqual({title:'Updated title only'});
});

test('invalid or oversized photo selection stays local and leaves a readable error',async({page})=>{
  await setup(page);let requests=0;
  await page.route('**/api/backend/posts',r=>{requests++;return r.fulfill({json:stored});});
  await form(page);const input=page.getByLabel('Listing photo',{exact:false});await expect(input).toBeVisible({timeout:5000});
  await input.setInputFiles({name:'unsafe.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});
  await expect(page.getByText('Choose a JPEG, PNG or WebP photo.',{exact:true})).toBeVisible();
  await input.setInputFiles({name:'large.png',mimeType:'image/png',buffer:Buffer.alloc(5*1024*1024+1)});
  await expect(page.getByText('Choose a photo no larger than 5 MiB.',{exact:true})).toBeVisible();
  expect(requests).toBe(0);
});

test('an ambiguous creation failure requires a workspace check instead of automatic replay',async({page})=>{
  await setup(page);let creates=0;
  await page.route('**/api/backend/posts',r=>{creates++;return r.abort('connectionreset');});
  await form(page);await page.getByRole('button',{name:'Save post',exact:true}).click();
  await expect(page.getByText('Check your workspace before creating another listing.',{exact:true})).toBeVisible({timeout:5000});
  await expect(page.getByRole('link',{name:'Check saved listings',exact:true})).toHaveAttribute('href','/workspace/posts');
  await expect(page.getByRole('button',{name:'Save post',exact:true})).toBeDisabled();expect(creates).toBe(1);
});

test('a photo version conflict requires a refreshed saved listing',async({page})=>{
  await setup(page);let uploads=0;
  await page.route('**/api/backend/posts',r=>r.fulfill({json:stored}));
  await page.route('**/api/backend/posts/22/photo',r=>{uploads++;return r.fulfill({status:409,json:{detail:'The photo changed. Refresh this listing before trying again.'}});});
  await form(page);const input=page.getByLabel('Listing photo',{exact:false});await expect(input).toBeVisible({timeout:5000});
  await input.setInputFiles(await pixels(page));await page.getByRole('button',{name:'Save post',exact:true}).click();
  await expect(page.getByRole('link',{name:'Open saved listing',exact:true})).toHaveAttribute('href','/marketplace/22');
  await expect(page.getByRole('button',{name:'Save post',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Retry photo',exact:true})).toBeDisabled();expect(uploads).toBe(1);
});

test('anonymous listing entry preserves the selected purpose through email sign-in',async({page})=>{
  await page.route('**/api/session*',r=>r.fulfill({json:{user:null,configured:true,csrfToken:'a'.repeat(64)}}));
  await page.goto('/marketplace/new?kind=supply');
  await expect(page.getByRole('link',{name:'Log in to continue',exact:true})).toHaveAttribute('href','/sign-in?next=%2Fmarketplace%2Fnew%3Fkind%3Dsupply',{timeout:5000});
});

test('local preview URLs are released after replacement clearing and leaving the form',async({page})=>{
  await page.addInitScript(()=>{
    const values:string[]=[];(window as unknown as {photoRevocations:string[]}).photoRevocations=values;
    const revoke=URL.revokeObjectURL.bind(URL);URL.revokeObjectURL=url=>{values.push(url);revoke(url);};
  });
  await setup(page);await form(page);const input=page.getByLabel('Listing photo',{exact:false});await expect(input).toBeVisible({timeout:5000});
  const file=await pixels(page);await input.setInputFiles(file);
  const preview=page.getByRole('img',{name:'Selected listing photo'});const first=await preview.getAttribute('src');
  await input.setInputFiles({...file,name:'replacement.png'});
  await expect.poll(()=>page.evaluate(url=>(window as unknown as {photoRevocations:string[]}).photoRevocations.includes(url!),first)).toBe(true);
  const second=await preview.getAttribute('src');await page.getByRole('button',{name:'Clear selected photo',exact:true}).click();
  await expect(preview).toHaveCount(0);
  await expect.poll(()=>page.evaluate(url=>(window as unknown as {photoRevocations:string[]}).photoRevocations.includes(url!),second)).toBe(true);
  await input.setInputFiles({...file,name:'final.png'});const third=await preview.getAttribute('src');
  await page.locator('header').getByRole('link',{name:'StarAct home',exact:true}).click();
  await expect.poll(()=>page.evaluate(url=>(window as unknown as {photoRevocations:string[]}).photoRevocations.includes(url!),third)).toBe(true);
});
