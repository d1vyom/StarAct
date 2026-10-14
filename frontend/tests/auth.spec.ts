import { test, expect } from '@playwright/test';
import { NextRequest, NextResponse } from 'next/server';
import { safeReturnPath, guardMutation } from '../src/lib/auth/csrf';
import { createAuthClient, sessionCookieOptions } from '../src/lib/auth/server';
import { POST as authAction } from '../src/app/auth/[action]/route';
import { GET as callback } from '../src/app/auth/callback/route';
import { GET as sessionHandler } from '../src/app/api/session/route';
import {emailDelivery} from '../src/lib/auth/email-delivery';

const realFetch = global.fetch;
const csrf = 'a'.repeat(64);
const user = { id: 'f37069e6-20cd-4e8c-a12a-0cc57b4c0a7f', email: 'isolated@example.test', email_confirmed_at: '2026-10-12T00:00:00Z', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: { description: 'x'.repeat(6000) }, created_at: '2026-10-12T00:00:00Z' };
const jwt = `${Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now()/1000)+3600, iat: Math.floor(Date.now()/1000) })).toString('base64url')}.test-signature`;
function actionRequest(body: Record<string, unknown> = { email: user.email, password: 'isolated-password' }, cookie = '') {
  return new NextRequest('https://staract.test/auth/sign-in', { method: 'POST', headers: { origin: 'https://staract.test', 'content-type': 'application/json', cookie: `staract-csrf=${csrf}; ${cookie}`, 'x-csrf-token': csrf }, body: JSON.stringify(body) });
}
test.afterEach(() => { global.fetch = realFetch; });

test('a separate local provider exposes only its explicitly selected loopback inbox',()=>{
  const original=process.env.AUTH_LOCAL_INBOX_URL;
  process.env.APP_ORIGIN='http://127.0.0.1:13000';process.env.SUPABASE_URL='http://127.0.0.1:15421';process.env.AUTH_EMAIL_DELIVERY='local';
  try{
    delete process.env.AUTH_LOCAL_INBOX_URL;
    expect(emailDelivery()).toEqual({emailDelivery:'unknown'});
    process.env.AUTH_LOCAL_INBOX_URL='http://127.0.0.1:15424';
    expect(emailDelivery()).toEqual({emailDelivery:'local',localInboxUrl:'http://127.0.0.1:15424'});
    for(const url of ['https://foreign.test','http://user:private@localhost:15424','http://localhost:15424/?token=private']){
      process.env.AUTH_LOCAL_INBOX_URL=url;expect(emailDelivery()).toEqual({emailDelivery:'unknown'});
    }
  }finally{if(original===undefined)delete process.env.AUTH_LOCAL_INBOX_URL;else process.env.AUTH_LOCAL_INBOX_URL=original;}
});

test.beforeEach(() => { process.env.APP_ORIGIN = 'https://staract.test'; process.env.AUTH_EMAIL_DELIVERY=''; });

test('unsafe return destinations cannot leave the app', () => {
  for (const path of ['//evil.test', '/\\evil.test', 'https://evil.test', '/%2f%2fevil.test', '/%5cevil.test', '/%252f%252fevil.test', '/\nevil.test']) {
    expect(safeReturnPath(path)).toBe('/workspace');
  }
  expect(safeReturnPath('/workspace?tab=orders')).toBe('/workspace?tab=orders');
});

test('retired Google initiation returns 410 without any provider request', async () => {
  let calls=0;
  global.fetch=async()=>{calls++;return Response.json({url:'https://project.test/auth/v1/authorize'});};
  const response=await authAction(actionRequest({}),{params:Promise.resolve({action:'google'})});
  expect(response.status).toBe(410);
  expect(calls).toBe(0);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  const foreign=new NextRequest('https://staract.test/auth/google',{method:'POST',headers:{origin:'https://evil.test'},body:'{}'});
  expect((await authAction(foreign,{params:Promise.resolve({action:'google'})})).status).toBe(403);
});

test('mutations require both configured origin and matching csrf proof', () => {
  const token = 'a'.repeat(64);
  const headers = { origin: 'https://staract.test', cookie: `staract-csrf=${token}`, 'x-csrf-token': token };
  expect(() => guardMutation(new Request('https://staract.test/api/session', { method: 'POST', headers }))).not.toThrow();
  for (const change of [{ origin: 'https://evil.test' }, { 'x-csrf-token': '' }, { cookie: '' }, { origin: '' }, { 'x-csrf-token': 'b'.repeat(64) }]) {
    expect(() => guardMutation(new Request('https://staract.test/api/session', { method: 'POST', headers: { ...headers, ...change } }))).toThrow();
  }
});

test('session cookies are http-only, host-scoped, Lax and secure on https', () => {
  expect(sessionCookieOptions()).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
  expect(sessionCookieOptions()).not.toHaveProperty('domain');
});

test('two requests create isolated clients rather than sharing session state', () => {
  process.env.SUPABASE_URL = 'https://project.test';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'public-test-key';
  const a = createAuthClient(new NextRequest('https://staract.test'), new NextResponse());
  const b = createAuthClient(new NextRequest('https://staract.test'), new NextResponse());
  expect(a).not.toBe(b);
});

test('successful password sign-in writes chunked http-only cookies, never JSON credentials', async () => {
  process.env.SUPABASE_URL = 'https://project.test'; process.env.SUPABASE_PUBLISHABLE_KEY = 'public-test-key';
  global.fetch = async () => Response.json({ user, access_token: jwt, refresh_token: 'private-refresh-test', expires_in: 3600, token_type: 'bearer' });
  const response = await authAction(actionRequest(), { params: Promise.resolve({ action: 'sign-in' }) });
  expect(response.status).toBe(200);
  const body = JSON.stringify(await response.json());
  expect(body).not.toContain(jwt); expect(body).not.toContain('private-refresh-test'); expect(body).not.toContain('access_token');
  const cookies = response.cookies.getAll();
  expect(cookies.length).toBeGreaterThan(1);
  expect(cookies.every(cookie => cookie.httpOnly && cookie.secure && cookie.sameSite === 'lax' && cookie.path === '/')).toBe(true);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
});

test('provider outage returns a controlled recoverable error', async () => {
  process.env.SUPABASE_URL = 'https://project.test'; process.env.SUPABASE_PUBLISHABLE_KEY = 'public-test-key';
  global.fetch = async () => Response.json({ message: 'private provider error' }, { status: 503 });
  const response = await authAction(actionRequest(), { params: Promise.resolve({ action: 'sign-in' }) });
  expect(response.status).toBe(503);
  expect(JSON.stringify(await response.json())).not.toContain('private provider error');
});

test('callback without a valid PKCE verifier cannot create a session', async () => {
  process.env.SUPABASE_URL = 'https://project.test'; process.env.SUPABASE_PUBLISHABLE_KEY = 'public-test-key';
  global.fetch = async () => Response.json({ message: 'invalid verifier', error_code: 'bad_code_verifier' }, { status: 400 });
  const response = await callback(new NextRequest('https://staract.test/auth/callback?code=invalid&next=//evil.test'));
  expect(response.status).toBe(400);
  expect(response.headers.get('location')).toBeNull();
});

test('invalid browser callbacks return to account recovery without exposing the authorization code',async()=>{
  process.env.SUPABASE_URL='https://project.test';process.env.SUPABASE_PUBLISHABLE_KEY='public-test-key';
  global.fetch=async()=>Response.json({message:'invalid verifier',error_code:'bad_code_verifier'},{status:400});
  const response=await callback(new NextRequest('https://staract.test/auth/callback?code=private-test-code&next=//evil.test',{headers:{accept:'text/html'}}));
  expect(response.status).toBe(303);expect(response.headers.get('location')).toBe('https://staract.test/sign-in?link=invalid');
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(await response.text()).not.toContain('private-test-code');
  expect(response.cookies.getAll().filter(c=>/^staract-auth(?:\.\d+)?$/.test(c.name))).toEqual([]);
});

test('CSRF bootstrap works independently of identity provider availability', async () => {
  global.fetch = async () => { throw new Error('Provider must not be called'); };
  const response = await sessionHandler(new NextRequest('https://staract.test/api/session?csrf=1'));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ csrfToken: expect.stringMatching(/^[a-f0-9]{64}$/) });
  expect(response.cookies.get('staract-csrf')?.httpOnly).toBe(true);
});

test('auth body size is bounded before provider calls', async () => {
  global.fetch = async () => { throw new Error('Provider must not be called'); };
  const response = await authAction(actionRequest({ email: 'x'.repeat(18000), password: 'isolated-password' }), { params: Promise.resolve({ action: 'sign-in' }) });
  expect(response.status).toBe(413);
});

test('local sign-out clears chunked session cookies after provider revocation', async () => {
  process.env.SUPABASE_URL = 'https://project.test'; process.env.SUPABASE_PUBLISHABLE_KEY = 'public-test-key';
  global.fetch = async () => Response.json({ user, access_token: jwt, refresh_token: 'private-refresh-test', expires_in: 3600, token_type: 'bearer' });
  const signedIn = await authAction(actionRequest(), { params: Promise.resolve({ action: 'sign-in' }) });
  const cookie = signedIn.cookies.getAll().map(item => `${item.name}=${item.value}`).join('; ');
  let revoked = false;
  global.fetch = async (input) => {
    expect(String(input)).toContain('/auth/v1/logout?scope=local');
    revoked = true;
    return new Response(null, { status: 204 });
  };
  const response = await authAction(actionRequest({}, cookie), { params: Promise.resolve({ action: 'sign-out' }) });
  expect(response.status).toBe(200); expect(revoked).toBe(true);
  expect(response.cookies.getAll().filter(item => item.name.startsWith('staract-auth')).every(item => item.maxAge === 0)).toBe(true);
  expect(await response.json()).toEqual({ user: null });
});

test('confirmation feedback exposes the test inbox only for explicitly local app and provider',async()=>{
  for(const [origin,provider,mode,expected] of [
    ['http://localhost:3000','http://127.0.0.1:54321','local','local'],
    ['http://localhost:3000','http://127.0.0.1:54321','smtp','smtp'],
    ['https://staract.test','http://127.0.0.1:54321','local','unknown'],
    ['http://localhost:3000','https://project.test','local','unknown'],
  ]){
    process.env.APP_ORIGIN=origin;process.env.SUPABASE_URL=provider;process.env.AUTH_EMAIL_DELIVERY=mode;process.env.SUPABASE_PUBLISHABLE_KEY='public-test-key';
    global.fetch=async()=>Response.json({user,session:null});
    const request=new NextRequest(`${origin}/auth/sign-up`,{method:'POST',headers:{origin,'content-type':'application/json',cookie:`staract-csrf=${csrf}`,'x-csrf-token':csrf},body:JSON.stringify({email:user.email,password:'isolated-password'})});
    const response=await authAction(request,{params:Promise.resolve({action:'sign-up'})});
    expect(response.status).toBe(200);
    const body=await response.json();expect(body.emailDelivery).toBe(expected);
    if(expected==='local')expect(body.localInboxUrl).toBe('http://127.0.0.1:54324');
    else expect(body).not.toHaveProperty('localInboxUrl');
  }
});

test('confirmation resend creates PKCE cookies without revealing provider credentials or account existence',async()=>{
  process.env.SUPABASE_URL='https://project.test';process.env.SUPABASE_PUBLISHABLE_KEY='public-test-key';
  let payload:Record<string,unknown>={};
  global.fetch=async(input,init)=>{expect(String(input)).toContain('/auth/v1/resend?redirect_to=');payload=JSON.parse(String(init?.body));return Response.json({});};
  const response=await authAction(actionRequest({email:user.email,next:'/register'}),{params:Promise.resolve({action:'resend-confirmation'})});
  expect(response.status).toBe(200);expect(payload).toMatchObject({email:user.email,type:'signup',code_challenge:expect.any(String),code_challenge_method:'s256'});
  expect(response.cookies.getAll().some(c=>c.name.includes('code-verifier')&&c.httpOnly&&c.secure)).toBe(true);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  const body=await response.json();expect(body).not.toHaveProperty('user');expect(JSON.stringify(body)).not.toMatch(/access_token|refresh_token|code_challenge|code-verifier/);
  const invalid=await authAction(actionRequest({email:'invalid'}),{params:Promise.resolve({action:'resend-confirmation'})});expect(invalid.status).toBe(422);
  global.fetch=async()=>{throw new Error('Foreign request must not reach provider');};
  const foreign=new NextRequest('https://staract.test/auth/resend-confirmation',{method:'POST',headers:{origin:'https://evil.test'},body:'{}'});
  expect((await authAction(foreign,{params:Promise.resolve({action:'resend-confirmation'})})).status).toBe(403);
});

test('confirmation resend rate limits stay failures with a useful retry message',async()=>{
  process.env.SUPABASE_URL='https://project.test';process.env.SUPABASE_PUBLISHABLE_KEY='public-test-key';
  global.fetch=async()=>Response.json({message:'private provider quota detail'},{status:429});
  const response=await authAction(actionRequest({email:user.email}),{params:Promise.resolve({action:'resend-confirmation'})});
  expect(response.status).toBe(429);const body=await response.json();expect(body.detail).toMatch(/wait|try again later/i);expect(body.detail).not.toContain('private provider');
});
