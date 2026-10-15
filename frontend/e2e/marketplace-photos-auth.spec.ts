import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import type {Page} from '@playwright/test';
import {test,expect,API,BASE_URL,ADMIN_TOKEN} from './fixtures';
import {AUTH,account,login,mutation,read,cleanupAccounts,noBrowserSecrets} from './auth-support';

test.afterEach(async({page})=>cleanupAccounts(page.context()));

test('retained-data preparation can restore an Auth backup on a disposable provider',async()=>{
  test.setTimeout(90000);
  const auth=process.env.E2E_AUTH_CONTAINER||'';
  if(!/^supabase_auth_staract-local-auth-[a-z0-9]+$/.test(auth)||new URL(AUTH).port!=='15421')throw new Error('Owned disposable provider required for backup rehearsal');
  const container=auth.replace('supabase_auth_','supabase_db_');
  const folder=mkdtempSync(path.join(tmpdir(),'staract-photo-backup-test-'));
  const script=path.resolve('../scripts/prepare-local-photos.ps1');
  const command='$ErrorActionPreference="Stop"; $ast=[System.Management.Automation.Language.Parser]::ParseFile($args[0],[ref]$null,[ref]$null); $fn=$ast.FindAll({param($n) $n -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $n.Name -eq "Backup-Rehearse"},$true)[0]; . ([ScriptBlock]::Create($fn.Extent.Text)); $fullBackup=$args[1]; $result=Backup-Rehearse $args[2] "postgres" "auth"; if(-not $result.restore_verified){throw "Restore not verified"}; $result|ConvertTo-Json|Set-Content -LiteralPath (Join-Path $fullBackup "manifest.json")';
  try{
    let code=0;
    try{execFileSync('pwsh',['-NoProfile','-Command','& { '+command+' }',script,folder,container],{stdio:'ignore',windowsHide:true,timeout:60000});}catch(error){
      code=(error as {status?:number}).status||1;
      const diagnostic=readFileSync(path.join(folder,'auth-rehearsal.log'),'utf8');
      const reason=/permission denied|must be owner|must be superuser/i.test(diagnostic)?'restore role lacks required database privileges':/schema .*already exists/i.test(diagnostic)?'restore target has a pre-existing schema':/does not exist|not found/i.test(diagnostic)?'restore prerequisite is missing':'backup or restore command failed';
      console.error(`Local backup rehearsal: ${reason}.`);
    }
    expect(code,'Backup/restore command must succeed against the disposable provider').toBe(0);
    expect(JSON.parse(readFileSync(path.join(folder,'manifest.json'),'utf8')).restore_verified).toBe(true);
  }finally{
    expect(path.dirname(path.resolve(folder))).toBe(path.resolve(tmpdir()));
    rmSync(path.resolve(folder),{recursive:true,force:true});
  }
});

async function listing(page:Page) {
  const business=await mutation(page,'/api/backend/businesses',{name:'Isolated owner photo business',phone:'9876543210',type:'both',category:'general',description:'Disposable provider rehearsal',address:'Private isolated address',locality:'Meerut',city:'Meerut',publish_contact:false});
  expect(business.status).toBe(200);
  const post=await mutation(page,'/api/backend/posts',{business_id:business.data.id,kind:'supply',title:'Owner-provided product photo',description:'Local supply with a photo provided by its owner',quantity:'10',unit:'pieces',category:'general',visibility:'private',locality:'Meerut',indicative_price:null,availability:''});
  expect(post.status).toBe(200);
  return {businessId:business.data.id,postId:post.data.id};
}
async function upload(page:Page,id:number,version:string|null) {
  return page.evaluate(async({id,version})=>{
    const canvas=document.createElement('canvas');canvas.width=48;canvas.height=36;
    const context=canvas.getContext('2d')!;context.fillStyle='#ac815b';context.fillRect(0,0,48,36);
    const blob=await new Promise<Blob>(resolve=>canvas.toBlob(value=>resolve(value!),'image/png'));
    const form=new FormData();form.set('file',new File([blob],'owner.png',{type:'image/png'}));
    const csrf=await fetch('/api/session?csrf=1').then(r=>r.json());
    const response=await fetch(`/api/backend/posts/${id}/photo`,{method:'POST',headers:{'X-CSRF-Token':csrf.csrfToken,'If-Match':`"${version||'none'}"`},body:form});
    return {status:response.status,data:await response.json()};
  },{id,version});
}
async function remove(page:Page,id:number,version:string) {
  return page.evaluate(async({id,version})=>{
    const csrf=await fetch('/api/session?csrf=1').then(r=>r.json());
    const response=await fetch(`/api/backend/posts/${id}/photo`,{method:'DELETE',headers:{'X-CSRF-Token':csrf.csrfToken,'If-Match':`"${version}"`}});
    return {status:response.status,data:await response.json()};
  },{id,version});
}
async function review(id:number,verified:boolean) {
  const response=await fetch(`${API}/api/admin/businesses/${id}/verify`,{method:'POST',headers:{'X-Admin-Token':ADMIN_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({verified,reason:'Isolated real-provider photo rehearsal'}),signal:AbortSignal.timeout(15000)});
  expect(response.status).toBe(200);
}

test('real owner photos persist and obey private/public transitions and Storage denial',async({page,browser})=>{
  test.setTimeout(120000);
  const user=await account();await login(page,user);const {businessId,postId}=await listing(page);
  const first=await upload(page,postId,null);expect(first.status).toBe(200);
  const photo=first.data.photo;
  const image=await page.request.get(`${BASE_URL}${photo.url}`);
  expect(image.status()).toBe(200);expect(image.headers()['content-type']).toBe('image/webp');
  expect(image.headers()['cache-control']).toBe('private, no-store');expect((await image.body()).subarray(0,4).toString()).toBe('RIFF');
  await noBrowserSecrets(page.context(),page);
  const anonymous=await browser.newContext();
  try{
    expect((await anonymous.request.get(`${BASE_URL}${photo.url}`)).status()).toBe(404);
    await review(businessId,true);
    expect((await mutation(page,`/api/backend/posts/${postId}`,{visibility:'public'},'PATCH')).status).toBe(200);
    expect((await anonymous.request.get(`${BASE_URL}${photo.url}`)).status()).toBe(200);
    const key=`posts/${postId}/${photo.version.replaceAll('-','')}.webp`;
    const publicKey=process.env.E2E_AUTH_KEY!;
    const direct=await fetch(`${AUTH}/storage/v1/object/authenticated/staract-post-photos/${key}`,{headers:{apikey:publicKey},signal:AbortSignal.timeout(10000)});
    expect([400,401,403,404]).toContain(direct.status);
    const credentials=await fetch(`${AUTH}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:publicKey,'Content-Type':'application/json'},body:JSON.stringify({email:user.email,password:user.password}),signal:AbortSignal.timeout(10000)});
    expect(credentials.status).toBe(200);const token=(await credentials.json()).access_token;
    expect(Boolean(token)).toBe(true);
    const privateRead=await fetch(`${AUTH}/storage/v1/object/authenticated/staract-post-photos/${key}`,{headers:{apikey:publicKey,Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(10000)});
    expect([400,403,404]).toContain(privateRead.status);
    const privateWrite=await fetch(`${AUTH}/storage/v1/object/staract-post-photos/posts/${postId}/${crypto.randomUUID().replaceAll('-','')}.webp`,{method:'POST',headers:{apikey:publicKey,Authorization:`Bearer ${token}`,'Content-Type':'image/webp'},body:new Uint8Array(await image.body()),signal:AbortSignal.timeout(10000)});
    expect([400,403,404]).toContain(privateWrite.status);
    await review(businessId,false);
    expect((await anonymous.request.get(`${BASE_URL}${photo.url}`)).status()).toBe(404);
    expect((await mutation(page,`/api/backend/posts/${postId}`,{visibility:'private'},'PATCH')).status).toBe(200);
    const second=await upload(page,postId,photo.version);expect(second.status).toBe(200);
    expect(second.data.photo.version).not.toBe(photo.version);
    expect((await page.request.get(`${BASE_URL}${photo.url}`)).status()).toBe(404);
    const removed=await remove(page,postId,second.data.photo.version);expect(removed.status).toBe(200);expect(removed.data.photo).toBeNull();
    expect((await page.request.get(`${BASE_URL}${second.data.photo.url}`)).status()).toBe(404);
  }finally{await anonymous.close();}
});

test('Storage interruption preserves account access text browsing and the previous cover',async({page})=>{
  test.setTimeout(120000);
  const container=process.env.E2E_STORAGE_CONTAINER||'';
  if(!/^supabase_storage_staract-local-auth-[a-z0-9]+$/.test(container)||container!==process.env.E2E_AUTH_CONTAINER?.replace('supabase_auth_','supabase_storage_'))throw new Error('Selected owned Storage container required');
  const user=await account();await login(page,user);const {postId}=await listing(page);
  const first=await upload(page,postId,null);expect(first.status).toBe(200);const version=first.data.photo.version;
  const docker=process.env.E2E_DOCKER_COMMAND||'docker';
  try{
    execFileSync(docker,['stop',container],{stdio:'ignore',windowsHide:true,timeout:20000});
    expect((await read(page,'/api/session')).status).toBe(200);
    expect((await read(page,'/api/backend/posts')).status).toBe(200);
    expect((await upload(page,postId,version)).status).toBe(503);
    expect((await read(page,`/api/backend/posts/${postId}`)).data.photo.version).toBe(version);
  }finally{execFileSync(docker,['start',container],{stdio:'ignore',windowsHide:true,timeout:20000});}
  await expect.poll(async()=>(await page.request.get(`${BASE_URL}${first.data.photo.url}`)).status(),{timeout:25000}).toBe(200);
});

test('real owner interface previews saves replaces and removes its listing photo',async({page})=>{
  test.setTimeout(120000);
  const user=await account();await login(page,user);
  const business=await mutation(page,'/api/backend/businesses',{name:'Isolated photo interface business',phone:'9876543210',type:'both',category:'general',description:'Disposable owner interface rehearsal',address:'Private isolated address',locality:'Meerut',city:'Meerut',publish_contact:false});
  expect(business.status).toBe(200);
  await page.goto('/marketplace/new?kind=supply');
  await expect(page.getByLabel('Post kind',{exact:true})).toHaveValue('supply');
  await page.getByLabel('Title',{exact:true}).fill('Isolated owner interface listing');
  await page.getByLabel('Description',{exact:true}).fill('Owner-provided goods description for a real local provider rehearsal.');
  await page.getByLabel('Quantity',{exact:true}).fill('10');await page.getByLabel('Unit',{exact:true}).fill('pieces');
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=48;c.height=36;c.getContext('2d')!.fillRect(0,0,48,36);return c.toDataURL('image/png').split(',')[1];});
  const image={name:'owner-interface.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')};
  await page.getByLabel('Listing photo',{exact:false}).setInputFiles(image);
  await expect(page.getByRole('img',{name:'Selected listing photo'})).toBeVisible();
  await page.getByRole('button',{name:'Save post',exact:true}).click();await expect(page).toHaveURL(/\/marketplace\/\d+$/);
  const id=Number(new URL(page.url()).pathname.split('/').at(-1));
  const first=(await read(page,`/api/backend/posts/${id}`)).data.photo.version;
  await expect(page.getByRole('img',{name:/photo provided by the business/})).toBeVisible();
  let textMutations=0;
  page.on('request',request=>{if(request.method()==='PATCH'&&new URL(request.url()).pathname===`/api/backend/posts/${id}`)textMutations++;});
  await page.getByRole('button',{name:'Edit post',exact:true}).click();
  const editor=page.getByRole('form',{name:'Listing details',exact:true});
  await editor.getByLabel('Listing photo',{exact:false}).setInputFiles({...image,name:'replacement.png'});
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),editor.getByRole('button',{name:'Save post',exact:true}).click()]);
  const current=(await read(page,`/api/backend/posts/${id}`)).data.photo;
  expect(current.version).not.toBe(first);
  expect(textMutations).toBe(0);
  await page.getByRole('button',{name:'Edit post',exact:true}).click();
  await editor.getByRole('button',{name:'Remove photo',exact:true}).click();
  await expect(editor.getByText('Photo removed.',{exact:true})).toBeVisible();
  await expect(page.getByRole('img',{name:/photo provided by the business/})).toHaveCount(0);
  expect((await read(page,`/api/backend/posts/${id}`)).data.photo).toBeNull();
  await noBrowserSecrets(page.context(),page);
});
