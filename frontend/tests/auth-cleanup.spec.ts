import {test,expect} from '@playwright/test';

let helpers:typeof import('../e2e/auth-support');
const originalFetch=global.fetch;
test.beforeAll(async()=>{
  const values={E2E_API_URL:'http://127.0.0.1:18000',E2E_BASE_URL:'http://127.0.0.1:13000',E2E_ADMIN_TOKEN:'test-only',E2E_RUN_ID:'11111111-1111-4111-8111-111111111111',E2E_AUTH_URL:'http://127.0.0.1:54321',E2E_AUTH_KEY:'test-only',E2E_AUTH_ADMIN_KEY:'test-only',E2E_MAIL_URL:'http://127.0.0.1:15424'};
  const previous=Object.fromEntries(Object.keys(values).map(key=>[key,process.env[key]]));
  Object.assign(process.env,values);
  try{helpers=await import('../e2e/auth-support');}
  finally{for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value;}}
});
test.afterEach(()=>{global.fetch=originalFetch;helpers.users.splice(0);});

test('temporary account cleanup closes active browser pages before deleting their account',async({browser})=>{
  const context=await browser.newContext();await context.newPage();
  helpers.users.push('11111111-1111-4111-8111-111111111111');
  global.fetch=async()=>{expect(context.pages()).toHaveLength(0);return new Response(null,{status:204});};
  try{await helpers.cleanupAccounts(context);}finally{await context.close();}
});

test('temporary account cleanup retries one transient deletion without discarding its ownership marker',async()=>{
  const id='11111111-1111-4111-8111-111111111111';helpers.users.push(id);let calls=0;
  global.fetch=async(input,init)=>{
    expect(String(input)).toBe(`http://127.0.0.1:54321/auth/v1/admin/users/${id}`);expect(init?.method).toBe('DELETE');
    expect(helpers.users).toContain(id);
    return ++calls===1?Response.json({code:'unexpected_failure'},{status:500}):new Response(null,{status:204});
  };
  await helpers.cleanupAccounts();expect(calls).toBe(2);expect(helpers.users).toEqual([]);
});

test('persistent temporary account cleanup errors remain failures and retain pending ownership',async()=>{
  const id='11111111-1111-4111-8111-111111111111';helpers.users.push(id);let calls=0;
  global.fetch=async()=>{calls++;return Response.json({code:'unexpected_failure'},{status:500});};
  await expect(helpers.cleanupAccounts()).rejects.toThrow('500');expect(calls).toBe(2);expect(helpers.users).toEqual([id]);
});

test('temporary account cleanup does not retry non-transient provider rejection',async()=>{
  const id='11111111-1111-4111-8111-111111111111';helpers.users.push(id);let calls=0;
  global.fetch=async()=>{calls++;return Response.json({code:'not_authorized'},{status:403});};
  await expect(helpers.cleanupAccounts()).rejects.toThrow('403');expect(calls).toBe(1);expect(helpers.users).toEqual([id]);
});
