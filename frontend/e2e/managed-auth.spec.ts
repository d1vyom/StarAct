import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {test,expect} from './fixtures';
import {account,cleanupAccounts,login,mailLink,mutation,noBrowserSecrets,provider,read,users} from './auth-support';
test.use({trace:'off',screenshot:'off',video:'off'});
test.afterEach(async()=>{
 try{await cleanupAccounts();}
 catch(error){
  const container=process.env.E2E_AUTH_CONTAINER||'';
  if(/^supabase_auth_staract-local-auth-[a-z0-9]+$/.test(container)){
   const logs=execFileSync(process.env.E2E_DOCKER_COMMAND||'docker',['logs','--since','2m',container],{encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true});
   console.error('Local Auth cleanup SQL classifiers:',JSON.stringify({deadlock:/deadlock detected/i.test(logs),serialization:/could not serialize/i.test(logs),foreignKey:/violates foreign key constraint/i.test(logs),constraintNames:[...logs.matchAll(/violates foreign key constraint ["\\]+([a-zA-Z0-9_]+)/g)].map(m=>m[1])}));
  }
  throw error;
 }
});
test('real confirmed signup, PKCE replay, recovery and sign-out',async({page,context})=>{
 const email=`staract-signup-${randomUUID()}@example.test`,password=`Local-${randomUUID()}-9a!`;
 await page.goto('/sign-in');await page.getByRole('button',{name:'Create an account',exact:true}).click();
 await page.getByLabel('Email address').fill(email);await page.getByLabel(/^Password/).fill(password);await page.getByRole('button',{name:'Create account',exact:true}).click();
 await expect(page.getByText(/Confirm your email using the link/)).toBeVisible();
 const list=await provider('admin/users',undefined,'GET');const user=list.users.find((u:{email:string})=>u.email===email);expect(Boolean(user)).toBe(true);users.push(user.id);
 expect((await mutation(page,'/auth/sign-in',{email,password})).status).toBe(400);expect((await read(page,'/api/session')).data.user).toBeNull();
 const firstLink=await mailLink(email);
 await expect(page.getByRole('link',{name:'Open local email inbox',exact:true})).toBeVisible();
 // Only the disposable provider uses a one-second email cooldown.
 await new Promise(resolve=>setTimeout(resolve,1100));
 await page.getByRole('button',{name:'Resend confirmation email',exact:true}).click();
 await expect(page.getByText(/If your account is awaiting confirmation/)).toBeVisible();
 let latestLink='';await expect.poll(async()=>{latestLink=await mailLink(email);return latestLink!==firstLink;}).toBe(true);
 let callback='';page.on('request',r=>{if(new URL(r.url()).pathname==='/auth/callback'&&new URL(r.url()).searchParams.has('code'))callback=r.url();});
 await page.goto(latestLink);await expect(page).toHaveURL(/\/workspace/);await noBrowserSecrets(context,page);
 expect(Boolean(callback)).toBe(true);const replay=await context.request.get(callback,{maxRedirects:0});expect(replay.status()).toBe(400);
 const foreign=await context.browser()!.newContext();try{expect((await foreign.request.get(callback,{maxRedirects:0})).status()).toBe(400);}finally{await foreign.close();}
 expect((await mutation(page,'/auth/sign-out')).status).toBe(200);
 await page.goto('/sign-in');await page.getByRole('button',{name:'Forgot password?'}).click();await page.getByLabel('Email address').fill(email);await page.getByRole('button',{name:'Send recovery link'}).click();await expect(page.getByText(/If an account exists/)).toBeVisible();
 await page.goto(await mailLink(email));await expect(page).toHaveURL(/\/reset-password/);
 const replacement=`Changed-${randomUUID()}-3b!`;await page.getByLabel('New password').fill(replacement);await page.getByRole('button',{name:'Update password'}).click();await expect(page.getByText('Your password is updated.')).toBeVisible();
 await mutation(page,'/auth/sign-out');expect((await mutation(page,'/auth/sign-in',{email,password})).status).toBe(400);await login(page,{email,password:replacement});await noBrowserSecrets(context,page);
 await mutation(page,'/auth/sign-out');expect((await read(page,'/api/session')).data.user).toBeNull();expect((await read(page,'/api/backend/workspace/overview')).status).toBe(401);
});
test('real two-tab refresh preserves independent account sessions',async({page,context})=>{
 test.setTimeout(150000);
 const user=await account();await login(page,user);const second=await context.newPage();await second.goto('/workspace');
 const stored=(await context.cookies()).filter(c=>/^staract-auth(?:\.\d+)?$/.test(c.name)).sort((a,b)=>a.name.localeCompare(b.name)).map(c=>c.value).join('');
 const session=JSON.parse(Buffer.from(stored.replace(/^base64-/,''),'base64url').toString());
 const claims=JSON.parse(Buffer.from(session.access_token.split('.')[1],'base64url').toString());
 const wait=claims.exp*1000-Date.now()+1500;expect(wait).toBeGreaterThan(0);expect(wait).toBeLessThan(65000);
 // The isolated provider uses 60-second JWTs; let a real token expire.
 await new Promise(resolve=>setTimeout(resolve,wait));expect(Date.now()).toBeGreaterThan(claims.exp*1000);
 await Promise.all([page.reload(),second.reload()]);
 const responses=await Promise.all([mutation(page,'/auth/refresh'),mutation(second,'/auth/refresh')]);expect(responses.map(r=>r.status)).toEqual([200,200]);
 expect((await read(page,'/api/session')).data.user.id).toBe(user.id);expect((await read(second,'/api/session')).data.user.id).toBe(user.id);await noBrowserSecrets(context,page);
});
test('real provider interruption recovers without losing team independence',async({page})=>{
 test.setTimeout(90000);
 const container=process.env.E2E_AUTH_CONTAINER||'';if(!/^supabase_auth_staract-local-auth-[a-z0-9]+$/.test(container))throw new Error('Owned local Auth container required for interruption rehearsal');
 const docker=process.env.E2E_DOCKER_COMMAND||'docker';const user=await account();await login(page,user);
 try{execFileSync(docker,['stop',container],{stdio:'ignore',windowsHide:true});expect((await read(page,'/api/session')).status).toBe(503);}
 finally{execFileSync(docker,['start',container],{stdio:'ignore',windowsHide:true});}
 await expect.poll(async()=>(await read(page,'/api/session')).status,{timeout:20000}).toBe(200);expect((await read(page,'/api/session')).data.user.id).toBe(user.id);
});
