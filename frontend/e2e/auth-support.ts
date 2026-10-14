import type {BrowserContext,Page} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {expect,BASE_URL} from './fixtures';

export const AUTH=process.env.E2E_AUTH_URL || '';
const KEY=process.env.E2E_AUTH_KEY || '';
const ADMIN=process.env.E2E_AUTH_ADMIN_KEY || '';
const MAIL=process.env.E2E_MAIL_URL || '';
if(!AUTH || !KEY || !ADMIN || !['127.0.0.1','localhost'].includes(new URL(AUTH).hostname))throw new Error('Real Auth tests require isolated local provider credentials');
if(!MAIL || !['127.0.0.1','localhost'].includes(new URL(MAIL).hostname))throw new Error('Real Auth tests require the selected isolated test inbox');
export const users:string[]=[];
export async function provider(path:string,body?:unknown,method='POST'){
 const response=await fetch(`${AUTH}/auth/v1/${path}`,{method,headers:{apikey:ADMIN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 if(!response.ok){
  const data=await response.json().catch(()=>({}));
  const code=typeof data.code==='string'&&/^[a-z_]{2,60}$/.test(data.code)?data.code:'unknown';
  throw Object.assign(new Error(`Local Auth administration failed (${response.status}; ${code})`),{status:response.status});
 }
 return response.status===204?null:response.json();
}
export async function cleanupAccounts(context?:BrowserContext){
 if(context)await context.close();
 for(const id of [...users]){
  try{await provider(`admin/users/${id}`,undefined,'DELETE');}
  catch(error){
   const status=(error as {status?:number}).status;
   if(!status||status<500||status>599)throw error;
   await new Promise(resolve=>setTimeout(resolve,250));
   await provider(`admin/users/${id}`,undefined,'DELETE');
  }
  users.splice(users.indexOf(id),1);
 }
}
export async function account(){
 const email=`staract-${randomUUID()}@example.test`;const password=`Local-${randomUUID()}-9a!`;
 const user=await provider('admin/users',{email,password,email_confirm:true});users.push(user.id);return {email,password,id:user.id};
}
export async function login(page:Page,user:{email:string;password:string}){
 await page.goto('/sign-in');await page.getByLabel('Email address').fill(user.email);await page.getByLabel(/^Password/).fill(user.password);
 await page.getByRole('button',{name:'Log in',exact:true}).click();await expect(page).toHaveURL(/\/workspace/);
}
export async function mutation(page:Page,path:string,body:unknown={},method='POST'){
 return page.evaluate(async({path,body,method})=>{
  const csrf=await fetch('/api/session?csrf=1').then(r=>r.json());
  const response=await fetch(path,{method,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf.csrfToken},body:JSON.stringify(body)});
  return {status:response.status,data:await response.json()};
 },{path,body,method});
}
export async function read(page:Page,path:string){return page.evaluate(async path=>{const r=await fetch(path);return {status:r.status,data:await r.json()};},path);}
export async function noBrowserSecrets(context:BrowserContext,page:Page){
 const cookies=(await context.cookies()).filter(c=>c.name.startsWith('staract-auth'));expect(cookies.length).toBeGreaterThan(0);expect(cookies.every(c=>c.httpOnly&&c.sameSite==='Lax')).toBe(true);
 expect(await page.evaluate(()=>Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter(k=>/token|auth|session/i.test(k)))).toEqual([]);
 const r=await context.request.get(`${BASE_URL}/api/session`);expect(r.headers()['cache-control']).toContain('no-store');const body=await r.json();expect(body).not.toHaveProperty('access_token');expect(body).not.toHaveProperty('refresh_token');
}
export async function mailLink(email:string){
 let id='';await expect.poll(async()=>{const list=await fetch(`${MAIL}/api/v1/messages`).then(r=>r.json());const message=list.messages.find((m:{To:{Address:string}[]})=>m.To.some(to=>to.Address===email));id=message?.ID||'';return Boolean(id);},{timeout:15000}).toBe(true);
 const message=await fetch(`${MAIL}/api/v1/message/${id}`).then(r=>r.json());
 const link=String(message.HTML).match(/href="([^"]+\/auth\/v1\/verify[^\"]+)"/)?.[1]?.replaceAll('&amp;','&');
 if(!link || new URL(link).origin!==AUTH)throw new Error('Local confirmation email did not contain the expected provider link');return link;
}
